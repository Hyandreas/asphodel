"use client";

import { timeAgo } from "@/lib/utils";

export interface HistoryItem {
  id: string;
  preview: string;
  created_at: string;
}

interface CaptureHistoryDrawerProps {
  open: boolean;
  items: HistoryItem[];
  onClose: () => void;
  onThread: (parentId: string) => void;
}

export function CaptureHistoryDrawer({
  open,
  items,
  onClose,
  onThread,
}: CaptureHistoryDrawerProps) {
  return (
    <aside
      className={`capture-history-drawer ${open ? "is-open" : ""}`}
      aria-hidden={!open}
    >
      <div className="flex items-center justify-between mb-3">
        <span className="capture-history-drawer__label">recent</span>
        <button
          type="button"
          onClick={onClose}
          className="capture-history-drawer__label hover:text-white"
          aria-label="Close history"
        >
          close
        </button>
      </div>

      {items.length === 0 && (
        <p className="text-xs text-[#4a4a4a] font-mono">
          No recent notes. Start writing.
        </p>
      )}

      {items.map((item) => (
        <button
          key={item.id}
          type="button"
          className="capture-history-item"
          onClick={() => onThread(item.id)}
        >
          <div className="capture-history-item__meta">
            {timeAgo(item.created_at)} — thread
          </div>
          {item.preview || "(empty)"}
        </button>
      ))}
    </aside>
  );
}
