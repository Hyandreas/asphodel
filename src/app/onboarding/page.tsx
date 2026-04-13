"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";

type ImportSource = "apple_notes" | "notion" | "keep" | "text";

const SOURCES: Array<{ id: ImportSource; label: string; hint: string }> = [
  {
    id: "apple_notes",
    label: "Apple Notes",
    hint: "Export from Notes → File → Export as PDF, or paste text below.",
  },
  {
    id: "notion",
    label: "Notion",
    hint: "Export a workspace as Markdown & CSV, then paste the .md contents.",
  },
  { id: "keep", label: "Google Keep", hint: "Takeout → Keep → paste here." },
  { id: "text", label: "Plain text", hint: "One note per blank-line-separated block." },
];

export default function OnboardingPage() {
  const router = useRouter();
  const [source, setSource] = useState<ImportSource>("text");
  const [raw, setRaw] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleImport() {
    setBusy(true);
    setError(null);

    // Split blank-line-separated blocks → one note each.
    const items = raw
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean)
      .map((raw_content) => ({ raw_content }));

    if (items.length === 0) {
      setError("Paste at least one note before importing.");
      setBusy(false);
      return;
    }

    const res = await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source, items }),
    });

    if (!res.ok) {
      const payload = (await res.json().catch(() => null)) as
        | { error?: string }
        | null;
      setError(payload?.error || "Import failed.");
      setBusy(false);
      return;
    }

    router.push("/inbox");
  }

  async function handleSkip() {
    setBusy(true);
    await fetch("/api/import", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ source: "text", items: [{ raw_content: " " }] }),
    }).catch(() => {});
    router.push("/capture");
  }

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center p-8"
      style={{ background: "#000000" }}
    >
      <div className="w-full max-w-xl">
        <p
          className="text-[10px] uppercase tracking-[0.4em] mb-4"
          style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
        >
          the junk drawer
        </p>
        <h1
          className="text-2xl mb-2"
          style={{
            fontFamily: "var(--font-serif)",
            color: "#FFFFFF",
          }}
        >
          Drop everything in.
        </h1>
        <p
          className="text-sm mb-6"
          style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
        >
          Paste your messy notes from wherever. Asphodel will sort them later.
          You can skip this and start fresh.
        </p>

        <div className="flex flex-wrap gap-2 mb-4">
          {SOURCES.map((s) => (
            <button
              key={s.id}
              onClick={() => setSource(s.id)}
              className="text-[10px] px-3 py-1.5 rounded"
              style={{
                background: source === s.id ? "#E8E8E8" : "transparent",
                color: source === s.id ? "#000" : "#909090",
                border: "1px solid #2A2A2A",
                fontFamily: "var(--font-mono)",
              }}
            >
              {s.label}
            </button>
          ))}
        </div>
        <p
          className="text-[11px] mb-3"
          style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
        >
          {SOURCES.find((s) => s.id === source)?.hint}
        </p>

        <textarea
          value={raw}
          onChange={(e) => setRaw(e.target.value)}
          placeholder="Paste notes here. Separate notes with a blank line."
          rows={12}
          className="w-full bg-transparent outline-none rounded-xl p-4 text-sm"
          style={{
            color: "#E8E8E8",
            border: "1px solid #222222",
            fontFamily: "var(--font-mono)",
            lineHeight: 1.7,
          }}
          spellCheck={false}
        />

        {error && (
          <p
            className="mt-3 text-xs"
            style={{ color: "#F2B8B5", fontFamily: "var(--font-mono)" }}
          >
            {error}
          </p>
        )}

        <div className="mt-6 flex items-center gap-3">
          <button
            onClick={handleImport}
            disabled={busy}
            className="void-button-primary disabled:opacity-50"
          >
            import
          </button>
          <button
            onClick={handleSkip}
            disabled={busy}
            className="void-button-secondary disabled:opacity-50"
          >
            skip — start fresh
          </button>
        </div>
      </div>
    </main>
  );
}
