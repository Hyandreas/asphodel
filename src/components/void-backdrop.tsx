"use client";

import { cn } from "@/lib/utils";
import { useEffect, useId, useRef, useState } from "react";

type VoidBackdropVariant = "auth" | "capture" | "loading";

interface VoidBackdropProps {
  variant?: VoidBackdropVariant;
  awakened?: boolean;
  recording?: boolean;
  className?: string;
}

// Max pupil travel in SVG units from iris centre (iris r=108, leave margin).
const PUPIL_MAX = 56;

export function VoidBackdrop({
  variant = "auth",
  awakened = false,
  recording = false,
  className,
}: VoidBackdropProps) {
  const eyeId = useId().replace(/:/g, "");
  const clipPathId = `${eyeId}-clip`;
  const scleraGradientId = `${eyeId}-sclera`;
  const irisGradientId = `${eyeId}-iris`;
  const eyePath =
    "M 138 210 C 246 122, 414 82, 600 82 C 786 82, 954 122, 1062 210 C 954 298, 786 338, 600 338 C 414 338, 246 298, 138 210 Z";

  const svgRef = useRef<SVGSVGElement>(null);
  const [offset, setOffset] = useState({ x: 0, y: 0 });
  const [tracking, setTracking] = useState(false);

  useEffect(() => {
    let leaveTimer: ReturnType<typeof setTimeout> | null = null;

    function handleMove(e: MouseEvent) {
      const svg = svgRef.current;
      if (!svg) return;

      if (leaveTimer) {
        clearTimeout(leaveTimer);
        leaveTimer = null;
      }
      setTracking(true);

      const rect = svg.getBoundingClientRect();
      // Cursor relative to SVG element centre, normalised to [-1, 1].
      const nx = (e.clientX - (rect.left + rect.width / 2)) / (rect.width / 2);
      const ny = (e.clientY - (rect.top + rect.height / 2)) / (rect.height / 2);

      // Clamp to unit circle so the pupil stays inside the iris.
      const len = Math.sqrt(nx * nx + ny * ny);
      const scale = len > 1 ? 1 / len : 1;

      setOffset({
        x: nx * scale * PUPIL_MAX,
        y: ny * scale * PUPIL_MAX,
      });
    }

    function handleLeave() {
      // Small delay so a brief cursor exit doesn't snap back immediately.
      leaveTimer = setTimeout(() => {
        setTracking(false);
        setOffset({ x: 0, y: 0 });
      }, 800);
    }

    window.addEventListener("mousemove", handleMove);
    window.addEventListener("mouseleave", handleLeave);
    return () => {
      window.removeEventListener("mousemove", handleMove);
      window.removeEventListener("mouseleave", handleLeave);
      if (leaveTimer) clearTimeout(leaveTimer);
    };
  }, []);

  return (
    <div
      aria-hidden="true"
      className={cn(
        "void-scene",
        `void-scene--${variant}`,
        awakened && "is-awake",
        recording && "is-recording",
        className
      )}
    >
      <div className="void-scene__sheen" />
      <div className="void-scene__grain" />
      <div className="void-scene__vignette" />
      <div className="void-scene__eye-aura" />
      <svg
        ref={svgRef}
        className="void-scene__eye-svg"
        viewBox="0 0 1200 420"
        preserveAspectRatio="xMidYMid meet"
      >
        <defs>
          <clipPath id={clipPathId}>
            <path d={eyePath} />
          </clipPath>
          <radialGradient id={scleraGradientId} cx="50%" cy="50%" r="70%">
            <stop offset="0%" stopColor="#E2E0DA" />
            <stop offset="58%" stopColor="#C9C6BF" />
            <stop offset="82%" stopColor="#76726A" />
            <stop offset="100%" stopColor="#181818" />
          </radialGradient>
          <radialGradient id={irisGradientId} cx="38%" cy="35%" r="70%">
            <stop offset="0%" stopColor="#F8F8F8" />
            <stop offset="12%" stopColor="#BBBBBB" />
            <stop offset="40%" stopColor="#555555" />
            <stop offset="82%" stopColor="#111111" />
            <stop offset="100%" stopColor="#040404" />
          </radialGradient>
        </defs>

        <path className="void-scene__eye-frame-svg" d={eyePath} />

        <g clipPath={`url(#${clipPathId})`}>
          <rect
            className="void-scene__eye-white-svg"
            width="1200"
            height="420"
            fill={`url(#${scleraGradientId})`}
          />

          {/* Focus group — cursor-tracking overrides the CSS drift animation */}
          <g
            className={tracking ? undefined : "void-scene__eye-focus-svg"}
            style={
              tracking
                ? {
                    transform: `translate(${offset.x}px, ${offset.y}px)`,
                    transition: "transform 120ms cubic-bezier(0.22, 1, 0.36, 1)",
                  }
                : undefined
            }
          >
            <circle className="void-scene__eye-ring-svg" cx="600" cy="210" r="126" />
            <circle
              className="void-scene__eye-iris-svg"
              cx="600"
              cy="210"
              r="108"
              fill={`url(#${irisGradientId})`}
            />
            <circle className="void-scene__eye-pupil-svg" cx="600" cy="210" r="36" />
            <circle className="void-scene__eye-glint-svg" cx="566" cy="172" r="15" />
            <circle
              className="void-scene__eye-glint-svg void-scene__eye-glint-svg--minor"
              cx="624"
              cy="238"
              r="6"
            />
          </g>

          <ellipse
            className="void-scene__lid-svg void-scene__lid-svg--top"
            cx="600"
            cy="-140"
            rx="760"
            ry="250"
          />
          <ellipse
            className="void-scene__lid-svg void-scene__lid-svg--bottom"
            cx="600"
            cy="560"
            rx="760"
            ry="250"
          />
        </g>

        <path className="void-scene__eye-outline-svg" d={eyePath} />
      </svg>
      <div className="void-scene__pulse-line" />
      <div className="void-scene__pulse-core" />
    </div>
  );
}
