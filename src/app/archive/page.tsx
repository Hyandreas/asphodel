"use client";

import { createClient } from "@/lib/supabase/client";
import { getUserOrNull } from "@/lib/supabase/auth-errors";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { Note, NoteTypeTag } from "@/lib/types";
import { NOTE_TYPE_TAGS } from "@/lib/types";
import { NoteCard } from "@/components/note-card";
import { Nav } from "@/components/nav";
import { FieldView } from "@/components/field-view";
import { SemanticSearchDialog } from "@/components/semantic-search-dialog";

type ArchiveView = "list" | "timeline" | "field";

const PREBUILT_QUERIES: Array<{ id: string; label: string; query: string }> = [
  { id: "thinking", label: "what have I been thinking about lately?", query: "what have I been thinking about lately" },
  { id: "unanswered", label: "what questions haven't I answered yet?", query: "unresolved questions things I haven't answered yet" },
  { id: "concluded", label: "what did I conclude?", query: "conclusions decisions things I resolved or figured out" },
  { id: "recurring", label: "what ideas came up more than once?", query: "ideas that came up more than once recurring themes this month" },
];

function groupByMonth(notes: Note[]) {
  const map = new Map<string, Note[]>();
  for (const note of notes) {
    const d = new Date(note.archived_at ?? note.created_at);
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
    const existing = map.get(key) ?? [];
    existing.push(note);
    map.set(key, existing);
  }
  return Array.from(map.entries()).sort((a, b) => (a[0] < b[0] ? 1 : -1));
}

export default function ArchivePage() {
  const [notes, setNotes] = useState<Note[]>([]);
  const [activeTag, setActiveTag] = useState<NoteTypeTag | null>(null);
  const [view, setView] = useState<ArchiveView>("list");
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchSeed, setSearchSeed] = useState<string | null>(null);
  const cursorRef = useRef<HTMLDivElement>(null);
  const supabase = createClient();

  const loadNotes = useCallback(async () => {
    const { user } = await getUserOrNull(supabase);
    if (!user) return;

    let query = supabase
      .from("notes")
      .select("*")
      .eq("user_id", user.id)
      .not("archived_at", "is", null)
      .is("cleared_at", null)
      .order("archived_at", { ascending: false });

    if (activeTag) query = query.eq("type_tag", activeTag);

    const { data } = await query;
    if (data) setNotes(data);
  }, [supabase, activeTag]);

  useEffect(() => {
    const timeoutId = window.setTimeout(() => void loadNotes(), 0);
    return () => window.clearTimeout(timeoutId);
  }, [loadNotes]);

  // Custom cursor
  useEffect(() => {
    function handleMove(e: MouseEvent) {
      if (cursorRef.current) {
        cursorRef.current.style.transform = `translate(${e.clientX}px, ${e.clientY}px) translate(-50%, -50%)`;
      }
    }
    window.addEventListener("mousemove", handleMove);
    return () => window.removeEventListener("mousemove", handleMove);
  }, []);

  // ⌘K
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

  async function handleRestore(noteId: string) {
    await fetch("/api/notes", {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ note_id: noteId, action: "restore" }),
    });
    setNotes((prev) => prev.filter((n) => n.id !== noteId));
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

  function exportMarkdown() {
    const md = notes
      .map((n) => {
        const header = `## ${n.type_tag || "note"} — ${new Date(
          n.archived_at ?? n.created_at
        ).toLocaleDateString()}`;
        const body = n.distilled_content ?? n.raw_content ?? "";
        return `${header}\n\n${body}\n`;
      })
      .join("\n---\n\n");
    const blob = new Blob([md], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = `asphodel-archive-${new Date().toISOString().slice(0, 10)}.md`;
    a.click();
    URL.revokeObjectURL(url);
  }

  const timelineGroups = useMemo(() => groupByMonth(notes), [notes]);

  return (
    <div
      className="flex flex-col flex-1 min-h-screen pb-20 transition-colors duration-[400ms] relative"
      style={{ background: "#080B14", cursor: "none" }}
    >
      <div className="archive-cosmos" aria-hidden="true" />
      <div ref={cursorRef} className="archive-cursor" aria-hidden="true" />

      <header className="px-6 md:px-16 pt-8 pb-4 relative z-10">
        <div className="flex items-center justify-between flex-wrap gap-3">
          <h1
            className="text-sm"
            style={{ color: "#3A4A6B", fontFamily: "var(--font-mono)" }}
          >
            archive
          </h1>

          <div className="flex items-center gap-2">
            {(["list", "timeline", "field"] as ArchiveView[]).map((v) => (
              <button
                key={v}
                onClick={() => setView(v)}
                className="text-[10px] px-2 py-1 rounded"
                style={{
                  background: view === v ? "#1A2035" : "transparent",
                  color: view === v ? "#C8D0E0" : "#3A4A6B",
                  border: "1px solid #1A2035",
                  fontFamily: "var(--font-mono)",
                }}
              >
                {v}
              </button>
            ))}
            <button
              onClick={() => setSearchOpen(true)}
              className="text-[10px] px-2 py-1 rounded"
              style={{
                color: "#3A4A6B",
                border: "1px solid #1A2035",
                fontFamily: "var(--font-mono)",
              }}
            >
              ⌘K
            </button>
            <button
              onClick={exportMarkdown}
              className="text-[10px] px-2 py-1 rounded"
              style={{
                color: "#3A4A6B",
                border: "1px solid #1A2035",
                fontFamily: "var(--font-mono)",
              }}
            >
              export
            </button>
          </div>
        </div>

        {/* Type tag filters */}
        <div className="flex flex-wrap gap-2 mt-4">
          <button
            onClick={() => setActiveTag(null)}
            className="text-[10px] px-2 py-1 rounded transition-colors"
            style={{
              background: !activeTag ? "#1A2035" : "#0E1220",
              color: !activeTag ? "#C8D0E0" : "#3A4A6B",
              fontFamily: "var(--font-mono)",
            }}
          >
            all
          </button>
          {NOTE_TYPE_TAGS.map((tag) => (
            <button
              key={tag}
              onClick={() => setActiveTag(tag)}
              className="text-[10px] px-2 py-1 rounded transition-colors"
              style={{
                background: activeTag === tag ? "#1A2035" : "#0E1220",
                color: activeTag === tag ? "#C8D0E0" : "#3A4A6B",
                fontFamily: "var(--font-mono)",
              }}
            >
              {tag}
            </button>
          ))}
        </div>

        {/* Pre-built queries */}
        <div className="flex flex-wrap gap-2 mt-3">
          {PREBUILT_QUERIES.map((q) => (
            <button
              key={q.id}
              onClick={() => {
                setSearchSeed(q.query);
                setSearchOpen(true);
              }}
              className="text-[10px] px-2 py-1 rounded italic"
              style={{
                border: "1px solid #1A2035",
                color: "#6F7A95",
                background: "transparent",
                fontFamily: "var(--font-serif)",
              }}
            >
              {q.label}
            </button>
          ))}
        </div>
      </header>

      <main className="flex-1 px-6 md:px-16 relative z-10">
        {notes.length === 0 ? (
          <p
            className="text-sm mt-20 text-center"
            style={{ color: "#3A4A6B", fontFamily: "var(--font-mono)" }}
          >
            nothing archived yet.
          </p>
        ) : view === "list" ? (
          <div className="flex flex-col gap-3">
            {notes.map((note) => (
              <NoteCard
                key={note.id}
                note={note}
                mode="archive"
                onRestore={handleRestore}
                onReact={handleReact}
              />
            ))}
          </div>
        ) : view === "timeline" ? (
          <div className="flex flex-col gap-6">
            {timelineGroups.map(([month, group]) => (
              <section key={month}>
                <h2
                  className="text-[10px] mb-3 uppercase tracking-[0.3em]"
                  style={{ color: "#3A4A6B", fontFamily: "var(--font-mono)" }}
                >
                  {month}
                </h2>
                <div className="flex flex-col gap-3">
                  {group.map((note) => (
                    <NoteCard
                      key={note.id}
                      note={note}
                      mode="archive"
                      onRestore={handleRestore}
                      onReact={handleReact}
                    />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <FieldView
            notes={notes}
            onSelect={(note) => {
              setSearchSeed(
                (note.distilled_content ?? note.raw_content ?? "").slice(0, 120)
              );
              setSearchOpen(true);
            }}
          />
        )}
      </main>

      <SemanticSearchDialog
        open={searchOpen}
        onClose={() => {
          setSearchOpen(false);
          setSearchSeed(null);
        }}
        initialQuery={searchSeed ?? ""}
      />

      <Nav />
    </div>
  );
}
