"use client";

import { createClient } from "@/lib/supabase/client";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { getSupabaseDataErrorMessage } from "@/lib/supabase/data-errors";
import { useCallback, useEffect, useState } from "react";
import type { Note, Surface, WeeklyDigest } from "@/lib/types";
import { NoteCard } from "@/components/note-card";
import { DistillSheet } from "@/components/distill-sheet";
import { WeeklyPatternCard } from "@/components/weekly-pattern-card";
import { Nav } from "@/components/nav";
import { SemanticSearchDialog } from "@/components/semantic-search-dialog";

function isAging(lastEdited: string) {
  const age = Date.now() - new Date(lastEdited).getTime();
  return age > 30 * 24 * 60 * 60 * 1000;
}

export default function InboxPage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [surfaces, setSurfaces] = useState<Record<string, Surface>>({});
  const [digest, setDigest] = useState<WeeklyDigest | null>(null);
  const [isPaid, setIsPaid] = useState(false);
  const [distillingId, setDistillingId] = useState<string | null>(null);
  const [distillingRaw, setDistillingRaw] = useState<string | undefined>(
    undefined
  );
  const [error, setError] = useState<string | null>(null);
  const [searchOpen, setSearchOpen] = useState(false);
  const supabase = createClient();

  const loadNotes = useCallback(async () => {
    const { user, error: userError } = await getUserOrNull(supabase);

    if (userError) {
      setError(
        getSupabaseDataErrorMessage(userError, "Could not verify your session.")
      );
      return;
    }
    if (!user) {
      setError("No signed-in user found.");
      return;
    }

    setError(null);

    const { data: notesData, error: notesError } = await supabase
      .from("notes")
      .select("*")
      .eq("user_id", user.id)
      .is("archived_at", null)
      .is("cleared_at", null)
      .order("last_edited_at", { ascending: false });

    if (notesError) {
      setError(
        getSupabaseDataErrorMessage(notesError, "Could not load your notes.")
      );
      return;
    }
    setNotes(notesData ?? []);

    const { data: surfacesData } = await supabase
      .from("surfaces")
      .select("*")
      .eq("user_id", user.id)
      .is("dismissed_at", null);

    if (surfacesData) {
      const map: Record<string, Surface> = {};
      surfacesData.forEach((s) => (map[s.note_id] = s));
      setSurfaces(map);
    }

    const { data: digestData } = await supabase
      .from("weekly_digests")
      .select("*")
      .eq("user_id", user.id)
      .is("viewed_at", null)
      .order("week_start", { ascending: false })
      .limit(1);

    setDigest(digestData && digestData[0] ? digestData[0] : null);

    const { data: profileData } = await supabase
      .from("user_profiles")
      .select("plan")
      .eq("user_id", user.id)
      .single();

    setIsPaid(profileData?.plan === "paid");
  }, [supabase]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => {
      void loadNotes();
    }, 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadNotes]);

  useEffect(() => {
    function handleKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === "k") {
        e.preventDefault();
        setSearchOpen(true);
      }
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, []);

  async function patchNote(
    noteId: string,
    action:
      | "archive"
      | "clear"
      | "restore"
      | "split"
      | "replace"
      | "keep-both",
    extras?: Record<string, unknown>
  ) {
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note_id: noteId, action, ...extras }),
    });
  }

  async function handleArchive(noteId: string) {
    await patchNote(noteId, "archive");
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
  }

  async function handleToggleTask(noteId: string, completed: boolean) {
    const now = completed ? new Date().toISOString() : null;
    await supabase
      .from("notes")
      .update({ task_completed_at: now })
      .eq("id", noteId);
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, task_completed_at: now } : n))
    );
  }

  async function handleAnswerQuestion(noteId: string) {
    const now = new Date().toISOString();
    await supabase
      .from("notes")
      .update({ question_answered_at: now })
      .eq("id", noteId);
    setNotes((prev) =>
      prev.map((n) =>
        n.id === noteId ? { ...n, question_answered_at: now } : n
      )
    );
  }

  async function handleReact(noteId: string, emoji: string) {
    await supabase
      .from("notes")
      .update({ reaction_emoji: emoji })
      .eq("id", noteId);
    setNotes((prev) =>
      prev.map((n) => (n.id === noteId ? { ...n, reaction_emoji: emoji } : n))
    );
  }

  async function handleSplit(noteId: string) {
    const note = notes.find((n) => n.id === noteId);
    if (!note?.raw_content) return;
    // Split on double-newline paragraphs — lightweight heuristic matching
    // the brief's "note splitting prompt."
    const pieces = note.raw_content
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);
    if (pieces.length < 2) {
      // Give up silently if we can't cleanly split.
      return;
    }
    await patchNote(noteId, "split", {
      split_into: pieces.map((raw_content) => ({ raw_content })),
    });
    await loadNotes();
  }

  async function handleShare(noteId: string) {
    const token = crypto.randomUUID().replace(/-/g, "").slice(0, 16);
    await supabase
      .from("notes")
      .update({ share_token: token })
      .eq("id", noteId);
    const url = `${window.location.origin}/share/${token}`;
    await navigator.clipboard.writeText(url).catch(() => {});
    window.alert(`Share link copied:\n${url}`);
  }

  async function handleDismissDigest(id: string) {
    await supabase
      .from("weekly_digests")
      .update({ viewed_at: new Date().toISOString() })
      .eq("id", id);
    setDigest(null);
  }

  return (
    <div
      className="flex flex-col flex-1 min-h-screen pb-20"
      style={{ background: "#000000" }}
    >
      <header className="px-6 md:px-16 pt-8 pb-4">
        <div className="flex items-center justify-between">
          <h1
            className="text-sm"
            style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
          >
            inbox
          </h1>
          <button
            onClick={() => setSearchOpen(true)}
            className="text-[10px] px-2 py-1 rounded"
            style={{
              color: "#565656",
              border: "1px solid #2A2A2A",
              fontFamily: "var(--font-mono)",
            }}
          >
            ⌘K search
          </button>
        </div>
      </header>

      <main className="flex-1 px-6 md:px-16">
        {error && (
          <p
            className="text-sm mt-8"
            style={{ color: "#C0C0C0", fontFamily: "var(--font-mono)" }}
          >
            {error}
          </p>
        )}

        {digest && (
          <WeeklyPatternCard digest={digest} onDismiss={handleDismissDigest} isPaid={isPaid} />
        )}

        {notes.length === 0 && !error ? (
          <p
            className="text-sm mt-20 text-center"
            style={{ color: "#303030", fontFamily: "var(--font-mono)" }}
          >
            the void is empty. capture something.
          </p>
        ) : (
          <div className="flex flex-col gap-0">
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                surface={surfaces[note.id]}
                mode="inbox"
                aging={isAging(note.last_edited_at)}
                onDistill={(id) => {
                  setDistillingId(id);
                  setDistillingRaw(note.raw_content ?? undefined);
                }}
                onArchive={handleArchive}
                onToggleTask={handleToggleTask}
                onAnswerQuestion={handleAnswerQuestion}
                onReact={handleReact}
                onSplit={handleSplit}
                onShare={handleShare}
              />
            ))}
          </div>
        )}
      </main>

      {distillingId && (
        <DistillSheet
          noteId={distillingId}
          rawPreview={distillingRaw}
          onComplete={(action) => {
            setDistillingId(null);
            setDistillingRaw(undefined);
            if (action !== "cancel") loadNotes();
          }}
        />
      )}

      <SemanticSearchDialog
        open={searchOpen}
        onClose={() => setSearchOpen(false)}
      />

      <Nav />
    </div>
  );
}
