"use client";

import { useEffect, useRef, useState } from "react";

interface SearchResult {
  id: string;
  raw_content: string | null;
  distilled_content: string | null;
  type_tag: string | null;
  created_at: string;
  archived_at: string | null;
  similarity: number;
}

interface SemanticSearchDialogProps {
  open: boolean;
  onClose: () => void;
  initialQuery?: string;
}

export function SemanticSearchDialog({
  open,
  onClose,
  initialQuery = "",
}: SemanticSearchDialogProps) {
  const [query, setQuery] = useState(initialQuery);
  const [results, setResults] = useState<SearchResult[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  useEffect(() => {
    if (open) {
      setQuery(initialQuery);
      setTimeout(() => inputRef.current?.focus(), 40);
    } else {
      setQuery("");
      setResults([]);
      setError(null);
    }
  }, [open, initialQuery]);

  useEffect(() => {
    if (!open) return;
    function handleKey(e: KeyboardEvent) {
      if (e.key === "Escape") onClose();
    }
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (!query.trim()) {
      setResults([]);
      return;
    }
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(async () => {
      setLoading(true);
      setError(null);
      try {
        const res = await fetch("/api/search", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ query, limit: 12 }),
        });
        const json = await res.json();
        if (!res.ok) throw new Error(json.error || "Search failed.");
        setResults(json.results ?? []);
      } catch (err) {
        setError(err instanceof Error ? err.message : "Search failed.");
      } finally {
        setLoading(false);
      }
    }, 320);
  }, [query]);

  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-[60] flex items-start justify-center pt-24"
      style={{ background: "rgba(0, 0, 0, 0.82)" }}
      onClick={onClose}
    >
      <div
        className="w-full max-w-xl rounded-2xl overflow-hidden"
        style={{
          background: "#07070b",
          border: "1px solid rgba(255,255,255,0.08)",
          boxShadow: "0 22px 72px rgba(0,0,0,0.74)",
        }}
        onClick={(e) => e.stopPropagation()}
      >
        <input
          ref={inputRef}
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="search the field…"
          className="w-full bg-transparent border-none outline-none px-5 py-4"
          style={{
            color: "#E8E8E8",
            fontFamily: "var(--font-mono)",
            fontSize: "14px",
            borderBottom: "1px solid rgba(255,255,255,0.06)",
          }}
          spellCheck={false}
        />

        <div className="max-h-[54vh] overflow-y-auto">
          {loading && (
            <div
              className="px-5 py-3 text-[11px]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              searching…
            </div>
          )}
          {error && (
            <div
              className="px-5 py-3 text-[11px]"
              style={{ color: "#F2B8B5", fontFamily: "var(--font-mono)" }}
            >
              {error}
            </div>
          )}
          {!loading && !error && query.trim() && results.length === 0 && (
            <div
              className="px-5 py-3 text-[11px]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              no matches.
            </div>
          )}
          {results.map((r) => (
            <div
              key={r.id}
              className="px-5 py-3"
              style={{ borderTop: "1px solid rgba(255,255,255,0.03)" }}
            >
              <div
                className="flex items-center gap-2 mb-1 text-[10px]"
                style={{ color: "#404040", fontFamily: "var(--font-mono)" }}
              >
                <span>{(r.similarity * 100).toFixed(0)}%</span>
                {r.type_tag && <span>· {r.type_tag}</span>}
                {r.archived_at && <span>· archived</span>}
              </div>
              <p
                className="text-[13px] leading-6"
                style={{
                  color: "#E8E8E8",
                  fontFamily: r.distilled_content
                    ? "var(--font-serif)"
                    : "var(--font-mono)",
                }}
              >
                {(r.distilled_content ?? r.raw_content ?? "").slice(0, 220)}
              </p>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
