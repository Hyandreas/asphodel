"use client";

import { useState } from "react";
import type { Note, Surface } from "@/lib/types";
import { timeAgo } from "@/lib/utils";

function getNoteAgingOpacity(lastEdited: string): number {
  const ageMs = Date.now() - new Date(lastEdited).getTime();
  const ageDays = ageMs / (1000 * 60 * 60 * 24);
  if (ageDays <= 0) return 1.0;
  if (ageDays >= 30) return 0.6;
  // Linear scale: day 0 = 1.0, day 30 = 0.6
  return 1.0 - (ageDays / 30) * 0.4;
}

interface NoteCardProps {
  note: Note;
  surface?: Surface | null;
  mode: "inbox" | "archive";
  onDistill?: (noteId: string) => void;
  onArchive?: (noteId: string) => void;
  onRestore?: (noteId: string) => void;
  onToggleTask?: (noteId: string, completed: boolean) => void;
  onAnswerQuestion?: (noteId: string) => void;
  onReact?: (noteId: string, emoji: string) => void;
  onShare?: (noteId: string) => void;
  onSplit?: (noteId: string) => void;
  aging?: boolean; // shows 30d warning pill
}

export function NoteCard({
  note,
  surface,
  mode,
  onDistill,
  onArchive,
  onRestore,
  onToggleTask,
  onAnswerQuestion,
  onReact,
  onShare,
  onSplit,
  aging,
}: NoteCardProps) {
  const [showActions, setShowActions] = useState(false);
  const isDistilled = !!note.distilled_content;
  const isTask = note.type_tag === "task";
  const isQuestion = note.type_tag === "question";
  const isFeeling = note.type_tag === "feeling";
  const taskDone = !!note.task_completed_at;
  const questionAnswered = !!note.question_answered_at;
  const agingOpacity = getNoteAgingOpacity(note.last_edited_at);

  const cardStyle =
    mode === "archive"
      ? {
          background: "#0E1220",
          borderRadius: "8px",
          padding: "16px 20px",
        }
      : {
          background: "transparent",
          borderBottom: "1px solid #2A2A2A",
          padding: "16px 0",
        };

  return (
    <div
      style={{ ...cardStyle, opacity: aging ? agingOpacity : 1 }}
      className="group relative"
      onMouseEnter={() => setShowActions(true)}
      onMouseLeave={() => setShowActions(false)}
    >
      {/* Type tag row */}
      <div className="flex items-center gap-2 mb-2 flex-wrap">
        {note.type_tag && (
          <span
            className="inline-block text-[10px] px-2 py-0.5 rounded"
            style={{
              background: mode === "archive" ? "#1A2035" : "#1a1a1a",
              color: mode === "archive" ? "#3A4A6B" : "#909090",
              fontFamily: "var(--font-mono)",
            }}
          >
            {note.type_tag}
          </span>
        )}
        {/* Distillation confidence dot — archive only, distilled notes */}
        {mode === "archive" && isDistilled && surface?.confidence != null && (
          <span
            title="distillation confidence"
            style={{
              display: "inline-block",
              width: "4px",
              height: "4px",
              borderRadius: "999px",
              background: "#C8D0E0",
              opacity: surface.confidence >= 0.85 ? 1 : Math.max(0.25, surface.confidence),
              flexShrink: 0,
            }}
          />
        )}
        {isTask && onToggleTask && (
          <button
            type="button"
            onClick={() => onToggleTask(note.id, !taskDone)}
            className="text-[10px] px-2 py-0.5 rounded border"
            style={{
              background: taskDone ? "#1a1a1a" : "transparent",
              borderColor: "#2A2A2A",
              color: taskDone ? "#9fd7a2" : "#909090",
              fontFamily: "var(--font-mono)",
            }}
            aria-pressed={taskDone}
          >
            {taskDone ? "✓ done" : "☐ mark done"}
          </button>
        )}
        {isQuestion && (
          <span
            className="inline-block text-[10px] px-2 py-0.5 rounded"
            style={{
              background: "transparent",
              border: "1px solid #2A2A2A",
              color: questionAnswered ? "#9fd7a2" : "#d4c98a",
              fontFamily: "var(--font-mono)",
            }}
          >
            {questionAnswered ? "answered" : "open"}
          </span>
        )}
        {isQuestion && !questionAnswered && onAnswerQuestion && (
          <button
            type="button"
            onClick={() => onAnswerQuestion(note.id)}
            className="text-[10px] px-2 py-0.5 rounded"
            style={{
              background: "#1a1a1a",
              color: "#E8E8E8",
              fontFamily: "var(--font-mono)",
            }}
          >
            answer
          </button>
        )}
        {aging && (
          <span
            className="inline-block text-[10px] px-2 py-0.5 rounded"
            style={{
              background: "rgba(212, 201, 138, 0.08)",
              color: "#d4c98a",
              fontFamily: "var(--font-mono)",
            }}
            title="Will auto-distill at day 37 if untouched"
          >
            aging — 30d
          </span>
        )}
      </div>

      {/* Content */}
      {isDistilled ? (
        <p
          className="distill-collapse"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "14px",
            lineHeight: 1.6,
            color: "#FFFFFF",
            textDecoration: taskDone ? "line-through" : "none",
            opacity: taskDone ? 0.5 : 1,
          }}
        >
          {note.distilled_content}
        </p>
      ) : (
        <p
          className="whitespace-pre-wrap"
          style={{
            fontFamily: isFeeling ? "var(--font-serif)" : "var(--font-mono)",
            fontStyle: isFeeling ? "italic" : "normal",
            fontSize: "14px",
            lineHeight: 1.8,
            color: mode === "archive" ? "#C8D0E0" : "#E8E8E8",
            textDecoration: taskDone ? "line-through" : "none",
            opacity: taskDone ? 0.5 : 1,
          }}
        >
          {note.raw_content}
        </p>
      )}

      {/* AI Surface — soul surfaces get special cosmic treatment */}
      {surface && !surface.dismissed_at && (
        <div
          style={{
            borderTop: `1px solid ${surface.surface_type === "soul" ? "#3A4A6B" : "#2A2A2A"}`,
            marginTop: "12px",
            paddingTop: "8px",
            animation: surface.surface_type === "soul"
              ? "soul-surface-rise 1200ms ease-out both"
              : "surface-fade 800ms ease-in 800ms both",
          }}
        >
          {surface.surface_type === "soul" && (
            <p
              style={{
                fontFamily: "var(--font-mono)",
                fontSize: "7px",
                color: "#3A4A6B",
                letterSpacing: "0.3em",
                textTransform: "uppercase",
                marginBottom: "4px",
              }}
            >
              from the field.
            </p>
          )}
          <p
            className={surface.surface_type === "soul" ? "" : "surface-text"}
            style={{
              fontSize: "12px",
              fontStyle: "italic",
              lineHeight: 1.6,
              color: surface.surface_type === "soul" ? "#3A4A6B" : "var(--text-surface)",
            }}
          >
            {surface.surface_text}
          </p>
          {surface.surface_type === "soul" && (
            <div
              style={{
                height: "1px",
                marginTop: "6px",
                background: "linear-gradient(90deg, #3A4A6B 0%, transparent 100%)",
                animation: "soul-shimmer 600ms ease-out 1200ms both",
                opacity: 0,
              }}
            />
          )}
        </div>
      )}

      {/* Reactions row */}
      {note.reaction_emoji && (
        <div className="mt-2 text-base">{note.reaction_emoji}</div>
      )}

      {/* Timestamp + split prompt */}
      <div className="flex items-center gap-3 mt-3">
        <span
          className="text-[10px]"
          style={{
            color: mode === "archive" ? "#3A4A6B" : "#303030",
            fontFamily: "var(--font-mono)",
          }}
        >
          {timeAgo(note.last_edited_at)}
        </span>
        {!note.split_dismissed && onSplit && (note.raw_content?.length ?? 0) > 280 && (
          <button
            type="button"
            onClick={() => onSplit(note.id)}
            className="text-[10px] underline"
            style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
          >
            split this note?
          </button>
        )}
      </div>

      {/* Hover actions */}
      {showActions && (
        <div
          className="absolute top-3 right-3 flex gap-2"
          style={{ opacity: 0.7 }}
        >
          {onReact && (
            <button
              onClick={() => onReact(note.id, "✦")}
              className="text-[10px] px-2 py-1 rounded transition-opacity hover:opacity-100"
              style={{
                background: "#2A2A2A",
                color: "#E8E8E8",
                fontFamily: "var(--font-mono)",
              }}
              title="React with ✦"
            >
              ✦
            </button>
          )}
          {onShare && (
            <button
              onClick={() => onShare(note.id)}
              className="text-[10px] px-2 py-1 rounded transition-opacity hover:opacity-100"
              style={{
                background: "#2A2A2A",
                color: "#909090",
                fontFamily: "var(--font-mono)",
              }}
            >
              share
            </button>
          )}
          {onDistill && !isDistilled && (
            <button
              onClick={() => onDistill(note.id)}
              className="text-[10px] px-2 py-1 rounded hover:opacity-100"
              style={{
                background: "#2A2A2A",
                color: "#E8E8E8",
                fontFamily: "var(--font-mono)",
                animation: "distill-btn-slide 200ms ease-out both",
              }}
            >
              distill
            </button>
          )}
          {onArchive && !note.archived_at && (
            <button
              onClick={() => onArchive(note.id)}
              className="text-[10px] px-2 py-1 rounded transition-opacity hover:opacity-100"
              style={{
                background: "#2A2A2A",
                color: "#909090",
                fontFamily: "var(--font-mono)",
              }}
            >
              archive
            </button>
          )}
          {onRestore && note.archived_at && (
            <button
              onClick={() => onRestore(note.id)}
              className="text-[10px] px-2 py-1 rounded transition-opacity hover:opacity-100"
              style={{
                background: "#1A2035",
                color: "#C8D0E0",
                fontFamily: "var(--font-mono)",
              }}
            >
              restore
            </button>
          )}
        </div>
      )}
    </div>
  );
}
