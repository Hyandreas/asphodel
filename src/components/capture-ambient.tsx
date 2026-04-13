"use client";

import { useEffect, useRef } from "react";

interface CaptureAmbientProps {
  hungry: boolean;        // content is empty or very short
  fed: boolean;           // has meaningful content
  idle: boolean;          // no typing for 45s
  focused: boolean;       // sustained typing for >20s
  arriving: boolean;      // sentence just completed (toggled off after animation)
  ripples: Array<{ id: number; x: number; y: number }>;
}

// Renders all 8 ambient capture layers. Stateless except for cursor tracking,
// which is kept in CSS vars so we don't thrash React per-frame on mousemove.
export function CaptureAmbient({
  hungry,
  fed,
  idle,
  focused,
  arriving,
  ripples,
}: CaptureAmbientProps) {
  const rootRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    if (!root) return;

    let hasCursor = false;
    const handleMove = (e: MouseEvent) => {
      if (!hasCursor) {
        root.classList.add("has-cursor");
        hasCursor = true;
      }
      root.style.setProperty("--cursor-x", `${e.clientX}px`);
      root.style.setProperty("--cursor-y", `${e.clientY}px`);
    };

    const handleLeave = () => {
      hasCursor = false;
      root.classList.remove("has-cursor");
    };

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseleave", handleLeave);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseleave", handleLeave);
    };
  }, []);

  const classes = [
    "capture-ambient",
    hungry && "is-hungry",
    fed && "is-fed",
    idle && "is-idle",
    focused && "is-focused",
    arriving && "is-arriving",
  ]
    .filter(Boolean)
    .join(" ");

  return (
    <div ref={rootRef} aria-hidden="true" className={classes}>
      <div className="capture-ambient__breath" />
      <div className="capture-ambient__grain" />
      <div className="capture-ambient__hunger-top" />
      <div className="capture-ambient__hunger-bottom" />
      <div className="capture-ambient__cursor" />
      <div className="capture-ambient__ripples">
        {ripples.map((r) => (
          <span
            key={r.id}
            className="capture-ripple"
            style={
              {
                "--ripple-x": `${r.x}px`,
                "--ripple-y": `${r.y}px`,
              } as React.CSSProperties
            }
          />
        ))}
      </div>
      <div className="capture-ambient__gravity" />
      <div className="capture-ambient__idle" />
      <div className="capture-ambient__focus" />
      <div className="capture-ambient__soul" />
      <div className="capture-ambient__soul" />
      <div className="capture-ambient__soul" />
    </div>
  );
}
