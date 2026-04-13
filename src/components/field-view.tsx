"use client";

import { useMemo } from "react";
import type { Note } from "@/lib/types";

interface FieldViewProps {
  notes: Note[];
  onSelect: (note: Note) => void;
}

// Deterministic pseudo-random position from the note id so reloads don't
// shuffle the constellation.
function hashPos(id: string, seed: number) {
  let h = seed;
  for (let i = 0; i < id.length; i++) {
    h = (h * 31 + id.charCodeAt(i)) & 0xffffffff;
  }
  return ((h >>> 0) % 1000) / 1000;
}

export function FieldView({ notes, onSelect }: FieldViewProps) {
  const positioned = useMemo(
    () =>
      notes.map((note) => ({
        note,
        top: 6 + hashPos(note.id, 17) * 82,
        left: 4 + hashPos(note.id, 91) * 86,
      })),
    [notes]
  );

  return (
    <div className="field-view">
      {positioned.map(({ note, top, left }) => (
        <button
          key={note.id}
          type="button"
          onClick={() => onSelect(note)}
          className="field-view__node"
          style={{ top: `${top}%`, left: `${left}%` }}
        >
          {(note.distilled_content ?? note.raw_content ?? "")
            .slice(0, 90)
            .trim()}
          {(note.distilled_content ?? note.raw_content ?? "").length > 90 &&
            "…"}
        </button>
      ))}
    </div>
  );
}
