"use client";

import { CaptureAmbient } from "@/components/capture-ambient";
import { CaptureTagPicker } from "@/components/capture-tag-picker";
import {
  CaptureHistoryDrawer,
  type HistoryItem,
} from "@/components/capture-history-drawer";
import {
  getTranscriptionUnavailableMessage,
  getTranscriptionProvider,
  getTranscriptionProviderLabel,
  providerSupportsTranscription,
} from "@/lib/ai/config";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { getSupabaseDataErrorMessage } from "@/lib/supabase/data-errors";
import { enqueueCapture } from "@/lib/offline/queue";
import type { NoteTypeTag } from "@/lib/types";
import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type ChangeEvent,
  type ClipboardEvent,
  type KeyboardEvent as ReactKeyboardEvent,
} from "react";
import { useRouter, useSearchParams } from "next/navigation";
import { History, Mic } from "lucide-react";

const GOOGLE_PREFERRED_RECORDING_MIME_TYPES = [
  "audio/ogg;codecs=opus",
  "audio/ogg",
  "audio/mp4",
  "audio/wav",
];

const IDLE_MS = 45_000;
const FOCUSED_MS = 20_000;
const SETTLE_MS = 1500;
const AUTOSAVE_MS = 2000;

function getPreferredRecordingMimeType(provider: string) {
  if (
    provider !== "google" ||
    typeof MediaRecorder === "undefined" ||
    typeof MediaRecorder.isTypeSupported !== "function"
  ) {
    return null;
  }
  return (
    GOOGLE_PREFERRED_RECORDING_MIME_TYPES.find((mimeType) =>
      MediaRecorder.isTypeSupported(mimeType)
    ) ?? null
  );
}

// Split on sentence boundaries — keeps the trailing punctuation with the
// prior sentence so styling lines up with what the user sees.
function splitSentences(text: string) {
  const parts: Array<{ text: string; settled: boolean }> = [];
  const regex = /([^.!?\n]*[.!?\n]+)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  while ((match = regex.exec(text)) !== null) {
    parts.push({ text: match[0], settled: true });
    lastIndex = match.index + match[0].length;
  }
  const trailing = text.slice(lastIndex);
  if (trailing.length > 0) {
    parts.push({ text: trailing, settled: false });
  }
  return parts;
}

export default function CapturePage() {
  const searchParams = useSearchParams();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);

  const transcriptionProvider = getTranscriptionProvider();
  const transcriptionAvailable = providerSupportsTranscription(
    transcriptionProvider
  );
  const transcriptionUnavailableMessage = getTranscriptionUnavailableMessage(
    transcriptionProvider
  );

  const [content, setContent] = useState("");
  const [noteId, setNoteId] = useState<string | null>(null);
  const [threadParentId, setThreadParentId] = useState<string | null>(
    searchParams.get("thread")
  );
  const [typeTag, setTypeTag] = useState<NoteTypeTag | null>(null);
  const [recording, setRecording] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [offline, setOffline] = useState(false);

  const [idle, setIdle] = useState(false);
  const [focused, setFocused] = useState(false);
  const [arriving, setArriving] = useState(false);
  const [ripples, setRipples] = useState<
    Array<{ id: number; x: number; y: number }>
  >([]);

  const [historyOpen, setHistoryOpen] = useState(false);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  const [showCharCount, setShowCharCount] = useState(false);
  const [threadPrompt, setThreadPrompt] = useState<{ id: string } | null>(null);

  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const settleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const saveTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const idleTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const focusTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const arrivingTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const mediaRecorderRef = useRef<MediaRecorder | null>(null);
  const rippleIdRef = useRef(0);
  const lastSentenceCountRef = useRef(0);

  const desktopCapture = searchParams.get("desktopCapture") === "1";
  const [showSplash, setShowSplash] = useState(desktopCapture);

  useEffect(() => {
    if (!desktopCapture) return;
    const t = setTimeout(() => setShowSplash(false), 520);
    return () => clearTimeout(t);
  }, [desktopCapture]);

  const hungry = content.trim().length < 12;
  const fed = content.trim().length >= 40;

  const saveNote = useCallback(
    async (text: string) => {
      const trimmed = text.trim();
      if (!trimmed) return false;

      setSaving(true);
      setError(null);

      const { user, error: userError } = await getUserOrNull(supabase);

      if (userError) {
        setSaving(false);
        setError(
          getSupabaseDataErrorMessage(userError, "Could not verify your session.")
        );
        return false;
      }

      if (!user) {
        setSaving(false);
        setError("Your session expired. Log in again and try saving once more.");
        return false;
      }

      const payload = {
        raw_content: text,
        type_tag: typeTag,
        thread_parent_id: threadParentId,
        last_edited_at: new Date().toISOString(),
      };

      try {
        let savedId = noteId;
        if (noteId) {
          const { error } = await supabase
            .from("notes")
            .update(payload)
            .eq("id", noteId);
          if (error) throw error;
        } else {
          const { data, error } = await supabase
            .from("notes")
            .insert({ user_id: user.id, ...payload })
            .select("id")
            .single();
          if (error) throw error;
          if (data) {
            setNoteId(data.id);
            savedId = data.id;
          }
        }
        setOffline(false);

        // Fire-and-forget: notify background pipeline. Inngest throttles
        // per-note_id so rapid autosaves collapse into one analysis pass.
        if (savedId) {
          void fetch("/api/notes", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ note_id: savedId }),
          }).catch(() => {});
        }
      } catch (err) {
        // Network or transient DB failure — drop into IndexedDB so the
        // capture is never lost. Background flush will replay on reconnect.
        await enqueueCapture({
          raw_content: text,
          thread_parent_id: threadParentId,
        });
        setOffline(true);
        setSaving(false);
        setError(
          getSupabaseDataErrorMessage(
            err,
            "Saved locally — will sync when you're back online."
          )
        );
        return false;
      }

      setSaving(false);
      return true;
    },
    [noteId, supabase, threadParentId, typeTag]
  );

  // Auto-focus on mount
  useEffect(() => {
    textareaRef.current?.focus();
  }, []);

  // Load recent notes once for history drawer + thread prompt
  useEffect(() => {
    let cancelled = false;
    (async () => {
      const { data } = await supabase
        .from("notes")
        .select("id, raw_content, created_at, last_edited_at")
        .is("archived_at", null)
        .is("cleared_at", null)
        .order("created_at", { ascending: false })
        .limit(8);
      if (cancelled || !data) return;
      setHistory(
        data.map((row) => ({
          id: row.id,
          preview: (row.raw_content ?? "").slice(0, 120),
          created_at: row.created_at,
        }))
      );
      // If the most recent note was saved within the last 60 minutes, offer threading
      const mostRecent = data[0];
      if (mostRecent) {
        const ageMs = Date.now() - new Date(mostRecent.last_edited_at ?? mostRecent.created_at).getTime();
        if (ageMs < 60 * 60 * 1000) {
          setThreadPrompt({ id: mostRecent.id });
        }
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [supabase]);

  // Escape to save and leave; Cmd/Ctrl+H to toggle history drawer
  useEffect(() => {
    function handleKeyDown(e: globalThis.KeyboardEvent) {
      if (e.key === "Escape") {
        e.preventDefault();
        if (historyOpen) {
          setHistoryOpen(false);
          return;
        }
        if (saveTimer.current) clearTimeout(saveTimer.current);
        void (async () => {
          const saved = await saveNote(content);
          if (saved) {
            if (desktopCapture && window.desktopShell) {
              await window.desktopShell.closeCurrentWindow();
              return;
            }
            router.push("/inbox");
          }
        })();
        return;
      }

      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "h") {
        e.preventDefault();
        setHistoryOpen((prev) => !prev);
      }
    }

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [content, desktopCapture, historyOpen, router, saveNote]);

  // Cleanup timers on unmount
  useEffect(() => {
    return () => {
      for (const t of [
        settleTimer,
        saveTimer,
        idleTimer,
        focusTimer,
        arrivingTimer,
      ]) {
        if (t.current) clearTimeout(t.current);
      }
    };
  }, []);

  // Online/offline badge
  useEffect(() => {
    if (typeof window === "undefined") return;
    const update = () => setOffline(!navigator.onLine);
    update();
    window.addEventListener("online", update);
    window.addEventListener("offline", update);
    return () => {
      window.removeEventListener("online", update);
      window.removeEventListener("offline", update);
    };
  }, []);

  function spawnRipple(x: number, y: number) {
    rippleIdRef.current += 1;
    const id = rippleIdRef.current;
    setRipples((prev) => [...prev.slice(-6), { id, x, y }]);
    setTimeout(() => {
      setRipples((prev) => prev.filter((r) => r.id !== id));
    }, 900);
  }

  function handleChange(e: ChangeEvent<HTMLTextAreaElement>) {
    const value = e.target.value;
    setContent(value);
    setError(null);
    setIdle(false);
    setShowCharCount(value.length > 500);

    // Per-sentence settling: when sentence count grows, fire gravity.
    const sentences = splitSentences(value);
    const settledCount = sentences.filter((s) => s.settled).length;
    if (settledCount > lastSentenceCountRef.current) {
      setArriving(true);
      if (arrivingTimer.current) clearTimeout(arrivingTimer.current);
      arrivingTimer.current = setTimeout(() => setArriving(false), 1400);
    }
    lastSentenceCountRef.current = settledCount;

    if (settleTimer.current) clearTimeout(settleTimer.current);
    settleTimer.current = setTimeout(() => {
      // Settling is driven by span classes below; nothing else to do here.
    }, SETTLE_MS);

    if (saveTimer.current) clearTimeout(saveTimer.current);
    saveTimer.current = setTimeout(() => saveNote(value), AUTOSAVE_MS);

    if (idleTimer.current) clearTimeout(idleTimer.current);
    idleTimer.current = setTimeout(() => setIdle(true), IDLE_MS);

    if (!focusTimer.current) {
      focusTimer.current = setTimeout(() => setFocused(true), FOCUSED_MS);
    }
  }

  function handleKeyPressRipple(e: ReactKeyboardEvent<HTMLTextAreaElement>) {
    const rect = e.currentTarget.getBoundingClientRect();
    // Approximate caret position — use the center of the textarea for now.
    // A perfect caret measurement would need a hidden mirror div; the visual
    // effect reads fine from textarea center since it moves with scroll.
    spawnRipple(rect.left + rect.width / 2, rect.top + rect.height / 3);
  }

  // Auto-resize textarea
  useEffect(() => {
    const el = textareaRef.current;
    if (el) {
      el.style.height = "auto";
      el.style.height = el.scrollHeight + "px";
    }
  }, [content]);

  async function toggleRecording() {
    if (!transcriptionAvailable) {
      setError(
        transcriptionUnavailableMessage ??
          "Voice transcription is unavailable for the active AI provider."
      );
      return;
    }

    if (recording && mediaRecorderRef.current) {
      mediaRecorderRef.current.stop();
      setRecording(false);
      return;
    }

    try {
      const preferredMimeType = getPreferredRecordingMimeType(
        transcriptionProvider
      );
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const mediaRecorder = preferredMimeType
        ? new MediaRecorder(stream, { mimeType: preferredMimeType })
        : new MediaRecorder(stream);
      const chunks: BlobPart[] = [];

      mediaRecorder.ondataavailable = (e) => chunks.push(e.data);
      mediaRecorder.onstop = async () => {
        stream.getTracks().forEach((t) => t.stop());
        const blob = new Blob(chunks, {
          type: preferredMimeType || mediaRecorder.mimeType || "audio/webm",
        });
        const formData = new FormData();
        formData.append("audio", blob);

        const res = await fetch("/api/transcribe", {
          method: "POST",
          body: formData,
        });
        if (res.ok) {
          const { text } = await res.json();
          setContent((prev) => (prev ? prev + "\n" + text : text));
          setError(null);
        } else {
          const payload = (await res.json().catch(() => null)) as
            | { error?: string }
            | null;
          setError(
            payload?.error ||
              "Transcription failed. Check your AI provider setup and try again."
          );
        }
      };

      mediaRecorderRef.current = mediaRecorder;
      mediaRecorder.start();
      setRecording(true);
    } catch {
      // Mic permission denied — fail silently.
    }
  }

  function handlePaste(e: ClipboardEvent<HTMLTextAreaElement>) {
    const items = e.clipboardData.items;
    for (const item of items) {
      if (item.type.startsWith("image/")) {
        e.preventDefault();
        const file = item.getAsFile();
        if (!file) return;

        const reader = new FileReader();
        reader.onload = () => {
          const dataUrl = reader.result as string;
          setContent((prev) => prev + `\n![image](${dataUrl})\n`);
        };
        reader.readAsDataURL(file);
      }
    }
  }

  const sentences = splitSentences(content);

  return (
    <div
      className="void-frame void-frame--capture group flex min-h-screen flex-1 flex-col overflow-hidden"
      style={{ background: "#000000", minHeight: "100vh" }}
    >
      {showSplash && <div className="liquid-void-splash" aria-hidden="true" />}
      <CaptureAmbient
        hungry={hungry}
        fed={fed}
        idle={idle}
        focused={focused}
        arriving={arriving}
        ripples={ripples}
      />

      {/* Rendered sentence overlay — purely visual, pointer-events:none */}
      <div
        aria-hidden="true"
        className="capture-text pointer-events-none absolute inset-0 z-[5] mx-auto w-full max-w-5xl whitespace-pre-wrap px-8 py-12 md:px-16 md:py-20"
        style={{ minHeight: "100vh" }}
      >
        {sentences.map((s, i) => (
          <span
            key={i}
            className={s.settled ? "sentence-settled" : "sentence-forming"}
          >
            {s.text}
          </span>
        ))}
      </div>

      <textarea
        ref={textareaRef}
        value={content}
        onChange={handleChange}
        onKeyDown={handleKeyPressRipple}
        onPaste={handlePaste}
        className="capture-text relative z-10 mx-auto flex-1 w-full max-w-5xl resize-none bg-transparent border-none outline-none px-8 py-12 md:px-16 md:py-20"
        style={{
          caretColor: "#909090",
          minHeight: "100vh",
          color: "transparent",
          WebkitTextFillColor: "transparent",
          background: "transparent",
          border: "none",
          outline: "none",
          resize: "none",
          appearance: "none",
          WebkitAppearance: "none",
          boxShadow: "none",
        }}
        spellCheck={false}
      />

      {/* Thread indicator */}
      {threadParentId && (
        <div
          className="fixed left-1/2 top-4 z-20 -translate-x-1/2 text-[0.62rem] tracking-[0.4em] uppercase"
          style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
        >
          threading — press ⎋ to save ·{" "}
          <button
            type="button"
            onClick={() => setThreadParentId(null)}
            className="underline hover:text-white"
          >
            unlink
          </button>
        </div>
      )}

      {/* Type-tag picker */}
      <div className="fixed bottom-6 left-6 z-20 opacity-30 transition-opacity group-hover:opacity-100">
        <CaptureTagPicker value={typeTag} onChange={setTypeTag} />
      </div>

      {error && (
        <div
          className="fixed left-4 right-4 top-4 text-xs md:left-auto md:right-4 md:max-w-sm"
          style={{ color: "#C0C0C0", fontFamily: "var(--font-mono)" }}
        >
          {error}
        </div>
      )}

      {/* History toggle */}
      <button
        type="button"
        onClick={() => setHistoryOpen((prev) => !prev)}
        className="fixed top-6 right-6 z-20 rounded-full p-3 transition-opacity duration-300 opacity-25 hover:opacity-80"
        title="Recent notes (⌘H)"
        aria-label="Open recent notes"
      >
        <History size={18} strokeWidth={1.5} style={{ color: "#909090" }} />
      </button>

      {/* Mic button — bottom right */}
      <button
        onClick={toggleRecording}
        className="fixed bottom-6 right-6 z-20 rounded-full p-3 transition-opacity duration-300 group-hover:opacity-80"
        style={{
          opacity: transcriptionAvailable ? (recording ? 0.82 : 0) : 0.35,
          background: recording ? "rgba(34, 34, 34, 0.7)" : "transparent",
          cursor: transcriptionAvailable ? "pointer" : "not-allowed",
          border: recording
            ? "1px solid rgba(232, 232, 232, 0.08)"
            : "1px solid transparent",
        }}
        title={
          transcriptionAvailable
            ? `Voice transcription via ${getTranscriptionProviderLabel(
                transcriptionProvider
              )}`
            : transcriptionUnavailableMessage ?? undefined
        }
      >
        <Mic
          size={20}
          strokeWidth={1.5}
          style={{
            color: transcriptionAvailable
              ? recording
                ? "#E8E8E8"
                : "#909090"
              : "#505050",
          }}
        />
      </button>

      {(saving || offline) && (
        <div
          className="fixed right-16 top-6 z-20 text-xs"
          style={{ color: "#404040", fontFamily: "var(--font-mono)" }}
        >
          {offline ? "offline — buffered" : "saving…"}
        </div>
      )}

      {/* Character count — appears after 500 chars, hides on typing */}
      {showCharCount && !saving && (
        <div
          className="fixed bottom-6 z-20 pointer-events-none"
          style={{
            right: "5rem",
            color: "#303030",
            fontFamily: "Helvetica, Arial, sans-serif",
            fontSize: "10px",
          }}
        >
          {content.length}
        </div>
      )}

      {/* "continue that thought?" thread prompt — whisper at bottom */}
      {threadPrompt && !threadParentId && content.trim().length === 0 && (
        <div
          className="fixed bottom-20 left-0 right-0 z-20 flex justify-center pointer-events-none"
        >
          <div
            style={{
              color: "#303030",
              fontFamily: "var(--font-mono)",
              fontSize: "11px",
              letterSpacing: "0.05em",
              pointerEvents: "auto",
            }}
          >
            continue that thought?{" "}
            <button
              type="button"
              onClick={() => {
                setThreadParentId(threadPrompt.id);
                setThreadPrompt(null);
              }}
              style={{
                color: "#505050",
                textDecoration: "underline",
                background: "none",
                border: "none",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                padding: 0,
              }}
            >
              link
            </button>
            {" · "}
            <button
              type="button"
              onClick={() => setThreadPrompt(null)}
              style={{
                color: "#404040",
                background: "none",
                border: "none",
                cursor: "pointer",
                fontFamily: "var(--font-mono)",
                fontSize: "11px",
                padding: 0,
              }}
            >
              dismiss
            </button>
          </div>
        </div>
      )}

      <CaptureHistoryDrawer
        open={historyOpen}
        items={history}
        onClose={() => setHistoryOpen(false)}
        onThread={(parentId) => {
          setThreadParentId(parentId);
          setNoteId(null);
          setContent("");
          setHistoryOpen(false);
          setTimeout(() => textareaRef.current?.focus(), 120);
        }}
      />
    </div>
  );
}
