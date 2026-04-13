"use client";

import {
  useLayoutEffect,
  useSyncExternalStore,
} from "react";
import { VoidBackdrop } from "@/components/void-backdrop";

const DEMO_HOLD_MS = 5000;
const FADE_MS = 600;

type LoadingSnapshot = {
  activeCount: number;
  fading: boolean;
  visible: boolean;
  name: string | null;
};

let snapshot: LoadingSnapshot = {
  activeCount: 0,
  fading: false,
  visible: false,
  name: null,
};

const listeners = new Set<() => void>();
let holdUntil = 0;
let fadeTimer: number | null = null;
let hideTimer: number | null = null;

function emitChange() {
  listeners.forEach((listener) => listener());
}

function clearTimers() {
  if (fadeTimer !== null) {
    window.clearTimeout(fadeTimer);
    fadeTimer = null;
  }

  if (hideTimer !== null) {
    window.clearTimeout(hideTimer);
    hideTimer = null;
  }
}

function beginLoading() {
  clearTimers();
  const startedAt = Date.now();
  holdUntil = Math.max(holdUntil, startedAt + DEMO_HOLD_MS);
  snapshot = {
    activeCount: snapshot.activeCount + 1,
    fading: false,
    visible: true,
    name: snapshot.name,
  };
  emitChange();
}

function endLoading() {
  const nextActiveCount = Math.max(0, snapshot.activeCount - 1);
  snapshot = {
    ...snapshot,
    activeCount: nextActiveCount,
  };
  emitChange();

  if (nextActiveCount > 0) {
    return;
  }

  clearTimers();

  fadeTimer = window.setTimeout(() => {
    snapshot = {
      ...snapshot,
      fading: true,
    };
    emitChange();

    hideTimer = window.setTimeout(() => {
      snapshot = {
        ...snapshot,
        fading: false,
        visible: false,
      };
      emitChange();
    }, FADE_MS);
  }, Math.max(holdUntil - Date.now(), 0));
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

function getSnapshot() {
  return snapshot;
}

export function primeLoading(name?: string | null) {
  if (snapshot.visible) return;
  clearTimers();
  snapshot = { activeCount: 0, fading: false, visible: true, name: name ?? null };
  emitChange();
}

type LongLoadingOverlayProps = {
  fading?: boolean;
  zIndex?: number;
  name?: string | null;
};

export function LongLoadingOverlay({
  fading = false,
  zIndex = 100,
  name,
}: LongLoadingOverlayProps) {
  useLayoutEffect(() => {
    if (fading) {
      document.documentElement.style.overflow = "";
      return;
    }
    document.documentElement.style.overflow = "hidden";
    return () => {
      document.documentElement.style.overflow = "";
    };
  }, [fading]);

  return (
    <div
      className="void-frame inset-0 flex min-h-screen items-center justify-center overflow-hidden bg-black"
      style={{
        position: "fixed",
        zIndex,
        transition: `opacity ${FADE_MS}ms ease`,
        opacity: fading ? 0 : 1,
        pointerEvents: fading ? "none" : "auto",
        cursor: fading ? "auto" : "none",
      }}
    >
      <VoidBackdrop variant="loading" awakened />

      <div className="relative z-10 flex flex-col items-center gap-4 px-6 text-center">
        <div className="space-y-2">
          <p className="text-[10px] uppercase tracking-[0.5em] text-[#4A4A4A]">
            asphodel
          </p>
          <p className="text-sm tracking-[0.28em] text-[#8F8F8F]">
            {name ? `hi, ${name}` : "entering the void"}
          </p>
        </div>
      </div>
    </div>
  );
}

export function RouteLoadingSignal() {
  useLayoutEffect(() => {
    beginLoading();
    return () => endLoading();
  }, []);

  return null;
}

export function LongLoadingHost() {
  const { fading, visible, name } = useSyncExternalStore(subscribe, getSnapshot, getSnapshot);

  if (!visible) {
    return null;
  }

  return <LongLoadingOverlay fading={fading} zIndex={110} name={name} />;
}
