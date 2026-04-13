"use client";

import type { WeeklyDigest } from "@/lib/types";

interface WeeklyPatternCardProps {
  digest: WeeklyDigest;
  onDismiss: (id: string) => void;
  isPaid?: boolean;
}

export function WeeklyPatternCard({ digest, onDismiss, isPaid = false }: WeeklyPatternCardProps) {
  return (
    <div
      className="relative mb-6 overflow-hidden"
      style={{
        background: "#101828",
        borderRadius: "0px",
        paddingLeft: "0px",
      }}
    >
      {/* Animated 2px left border drawing top-to-bottom over 600ms */}
      <div
        aria-hidden="true"
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: "2px",
          background: "#3A4A6B",
          height: "100%",
          transformOrigin: "top",
          animation: "weekly-border-draw 600ms ease-out both",
        }}
      />

      <div
        className="px-5 py-5"
        style={{
          animation: "weekly-content-fade 200ms ease-out 600ms both",
          opacity: 0,
          filter: isPaid ? "none" : "blur(6px)",
          userSelect: isPaid ? "auto" : "none",
        }}
      >
        <div
          className="text-[10px] uppercase tracking-[0.4em] mb-3"
          style={{ color: "#3A4A6B", fontFamily: "var(--font-mono)" }}
        >
          pattern from the week
        </div>
        <p
          className="mb-3"
          style={{
            fontFamily: "var(--font-serif)",
            fontSize: "15px",
            lineHeight: 1.6,
            color: "#C8D0E0",
          }}
        >
          {digest.theme_text}
        </p>
        {digest.open_question && (
          <p
            className="mb-3"
            style={{
              fontFamily: "var(--font-serif)",
              fontSize: "13px",
              fontStyle: "italic",
              lineHeight: 1.55,
              color: "#3A4A6B",
            }}
          >
            — {digest.open_question}
          </p>
        )}
        <button
          type="button"
          onClick={() => onDismiss(digest.id)}
          className="text-[10px]"
          style={{ color: "#404040", fontFamily: "var(--font-mono)" }}
        >
          dismiss
        </button>
      </div>

      {/* Free-user upgrade prompt — one line visible above the blur */}
      {!isPaid && (
        <div
          className="absolute inset-0 flex flex-col justify-end px-5 pb-4"
          style={{ pointerEvents: "none" }}
        >
          <p
            className="text-xs"
            style={{
              color: "#3A4A6B",
              fontFamily: "var(--font-mono)",
            }}
          >
            you have notes. here is what asphodel found in them.{" "}
            <a
              href="/settings"
              style={{ color: "#5A7AAB", textDecoration: "underline", pointerEvents: "auto" }}
            >
              unlock →
            </a>
          </p>
        </div>
      )}
    </div>
  );
}
