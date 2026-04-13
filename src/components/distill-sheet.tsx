"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import type { DistillMode } from "@/lib/types";

interface DistillSheetProps {
  noteId?: string;
  noteIds?: string[];            // for batch / comparative
  comparative?: boolean;
  rawPreview?: string;           // optional: original content length for confidence
  onComplete: (action: "keep-both" | "replace" | "cancel") => void;
}

const MODE_LABELS: Record<DistillMode, string> = {
  standard: "distill",
  question: "question",
  action: "action",
  title: "title",
};

const MODES: DistillMode[] = ["standard", "question", "action", "title"];

export function DistillSheet({
  noteId,
  noteIds,
  comparative,
  rawPreview,
  onComplete,
}: DistillSheetProps) {
  const [mode, setMode] = useState<DistillMode>("standard");
  const [chain, setChain] = useState(false);
  const [distilledText, setDistilledText] = useState("");
  const [streaming, setStreaming] = useState(true);
  const [editing, setEditing] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [retryKey, setRetryKey] = useState(0);
  const [saving, setSaving] = useState(false);

  const targetIds = useMemo(() => noteIds ?? (noteId ? [noteId] : []), [noteIds, noteId]);

  const confidence = useMemo(() => {
    if (!distilledText || !rawPreview) return null;
    // Heuristic: a distill with compression ratio 0.15–0.45 is "confident".
    const ratio = distilledText.length / Math.max(rawPreview.length, 1);
    if (ratio < 0.08 || ratio > 0.75) return "low";
    if (ratio < 0.2 || ratio > 0.55) return "medium";
    return "high";
  }, [distilledText, rawPreview]);

  const runDistill = useCallback(
    async (abortController: AbortController, nextMode: DistillMode, useChain: boolean) => {
      setDistilledText("");
      setStreaming(true);
      setEditing(false);
      setError(null);

      try {
        const payload: Record<string, unknown> = { mode: nextMode, chain: useChain };
        if (noteIds && noteIds.length > 0) {
          payload.note_ids = noteIds;
          if (comparative) payload.comparative = true;
        } else if (noteId) {
          payload.note_id = noteId;
        }

        const res = await fetch("/api/distill", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(payload),
          signal: abortController.signal,
        });

        if (!res.ok) {
          const message = await res.text();
          setError(message || "Could not distill this note.");
          return;
        }

        const text = await res.text();
        setDistilledText(text);
      } catch (err) {
        if (abortController.signal.aborted) return;
        setError(err instanceof Error ? err.message : "Could not distill this note.");
      } finally {
        setStreaming(false);
      }
    },
    [noteId, noteIds, comparative]
  );

  useEffect(() => {
    const abortController = new AbortController();
    void runDistill(abortController, mode, chain);
    return () => abortController.abort();
  }, [mode, chain, retryKey, runDistill]);

  async function handleAction(action: "keep-both" | "replace") {
    if (!noteId) {
      // Batch/comparative mode — nothing to save back against one note yet.
      onComplete(action);
      return;
    }

    setSaving(true);
    setError(null);

    try {
      const res = await fetch("/api/notes", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          note_id: noteId,
          distilled_content: distilledText,
          action,
        }),
      });

      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as
          | { error?: string }
          | null;
        setError(payload?.error || "Could not save the distilled note.");
        return;
      }

      onComplete(action);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Could not save the distilled note."
      );
    } finally {
      setSaving(false);
    }
  }

  const canSave = Boolean(noteId);

  return (
    <div
      className="fixed inset-x-0 bottom-0 z-50 flex flex-col distill-sheet"
      style={{
        background: "#000000",
        borderTop: "1px solid #2A2A2A",
        maxHeight: "60vh",
        animation: "distill-rise 420ms cubic-bezier(0.22, 1, 0.36, 1)",
      }}
    >
      {/* Mode switcher */}
      <div
        className="flex items-center gap-2 px-6 md:px-10 pt-4"
        style={{ borderBottom: "1px solid #1a1a1a" }}
      >
        {MODES.map((m) => (
          <button
            key={m}
            onClick={() => setMode(m)}
            disabled={streaming}
            className="text-[10px] px-2 py-1 rounded transition-colors disabled:opacity-30"
            style={{
              color: mode === m ? "#FFFFFF" : "#565656",
              borderBottom:
                mode === m ? "1px solid #FFFFFF" : "1px solid transparent",
              fontFamily: "var(--font-mono)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
          >
            {MODE_LABELS[m]}
          </button>
        ))}

        {targetIds.length === 1 && (
          <button
            onClick={() => setChain((c) => !c)}
            disabled={streaming}
            className="ml-2 text-[10px] px-2 py-1 rounded transition-colors disabled:opacity-30"
            style={{
              color: chain ? "#FFFFFF" : "#565656",
              border: chain ? "1px solid #FFFFFF" : "1px solid #2A2A2A",
              fontFamily: "var(--font-mono)",
              textTransform: "uppercase",
              letterSpacing: "0.08em",
            }}
            title="Chain: distill the already-distilled output"
          >
            chain
          </button>
        )}

        {confidence && !streaming && (
          <span
            className="ml-auto text-[10px]"
            style={{
              color:
                confidence === "high"
                  ? "#9fd7a2"
                  : confidence === "medium"
                  ? "#d4c98a"
                  : "#c88a8a",
              fontFamily: "var(--font-mono)",
              letterSpacing: "0.08em",
              textTransform: "uppercase",
            }}
          >
            {confidence} confidence
          </span>
        )}
      </div>

      <div className="flex-1 overflow-auto p-6 md:p-10">
        {error ? (
          <p
            style={{
              fontFamily: "var(--font-mono)",
              fontSize: "12px",
              lineHeight: 1.6,
              color: "#F2B8B5",
            }}
          >
            {error}
          </p>
        ) : editing ? (
          <textarea
            value={distilledText}
            onChange={(e) => setDistilledText(e.target.value)}
            className="w-full bg-transparent border-none outline-none resize-none"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "14px",
              lineHeight: 1.6,
              color: "#FFFFFF",
            }}
            rows={4}
            autoFocus
          />
        ) : (
          <p
            className="distill-output"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: mode === "title" ? "20px" : "14px",
              lineHeight: 1.6,
              color: "#FFFFFF",
              opacity: streaming ? 0.35 : 1,
              transition: "opacity 700ms ease",
            }}
          >
            {distilledText || (streaming ? "distilling…" : "")}
            {streaming && <span style={{ color: "#303030" }}>|</span>}
          </p>
        )}
      </div>

      {!streaming && (
        <div
          className="flex items-center gap-3 p-4 border-t flex-wrap"
          style={{ borderColor: "#2A2A2A" }}
        >
          {error ? (
            <button
              onClick={() => setRetryKey((value) => value + 1)}
              className="text-xs px-3 py-1.5 rounded"
              style={{
                background: "#2A2A2A",
                color: "#E8E8E8",
                fontFamily: "var(--font-mono)",
              }}
            >
              retry
            </button>
          ) : (
            <>
              {canSave && (
                <>
                  <button
                    onClick={() => handleAction("keep-both")}
                    disabled={saving}
                    className="text-xs px-3 py-1.5 rounded disabled:opacity-50"
                    style={{
                      background: "#2A2A2A",
                      color: "#E8E8E8",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    keep both
                  </button>
                  <button
                    onClick={() => handleAction("replace")}
                    disabled={saving}
                    className="text-xs px-3 py-1.5 rounded disabled:opacity-50"
                    style={{
                      background: "#E8E8E8",
                      color: "#000",
                      fontFamily: "var(--font-mono)",
                    }}
                  >
                    replace
                  </button>
                </>
              )}
              <button
                onClick={() => setEditing(!editing)}
                className="text-xs px-3 py-1.5 rounded"
                style={{
                  background: "transparent",
                  color: "#909090",
                  fontFamily: "var(--font-mono)",
                  border: "1px solid #2A2A2A",
                }}
              >
                {editing ? "done editing" : "edit"}
              </button>
              <button
                onClick={() => setRetryKey((v) => v + 1)}
                className="text-xs px-3 py-1.5 rounded"
                style={{
                  background: "transparent",
                  color: "#909090",
                  fontFamily: "var(--font-mono)",
                  border: "1px solid #2A2A2A",
                }}
                title="Re-distill from the same input"
              >
                re-distill
              </button>
            </>
          )}
          <button
            onClick={() => onComplete("cancel")}
            className="text-xs px-3 py-1.5 ml-auto"
            style={{ color: "#303030", fontFamily: "var(--font-mono)" }}
          >
            cancel
          </button>
        </div>
      )}
    </div>
  );
}
