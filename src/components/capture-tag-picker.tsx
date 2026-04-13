"use client";

import { NOTE_TYPE_TAGS, type NoteTypeTag } from "@/lib/types";

interface CaptureTagPickerProps {
  value: NoteTypeTag | null;
  onChange: (tag: NoteTypeTag | null) => void;
}

const TAG_LABELS: Record<NoteTypeTag, string> = {
  idea: "idea",
  task: "task",
  question: "question",
  observation: "obs",
  reference: "ref",
  "lecture-note": "lecture",
  feeling: "feeling",
};

export function CaptureTagPicker({ value, onChange }: CaptureTagPickerProps) {
  return (
    <div className="flex flex-wrap items-center gap-2">
      {NOTE_TYPE_TAGS.map((tag) => {
        const active = value === tag;
        return (
          <button
            key={tag}
            type="button"
            onClick={() => onChange(active ? null : tag)}
            className={`capture-tag-pill ${active ? "is-active" : ""}`}
            aria-pressed={active}
          >
            {TAG_LABELS[tag]}
          </button>
        );
      })}
    </div>
  );
}
