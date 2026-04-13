"use client";

import { startTransition, useState } from "react";
import { useRouter } from "next/navigation";
import { createClient } from "@/lib/supabase/client";
import { LongLoadingOverlay } from "@/components/long-loading-overlay";
import type { EducationLevel } from "@/lib/types";

const EDUCATION_LEVELS: Array<{ id: EducationLevel; label: string }> = [
  { id: "high-school", label: "high school" },
  { id: "undergraduate", label: "undergraduate" },
  { id: "postgraduate", label: "postgraduate / grad school" },
  { id: "vocational", label: "vocational / trade" },
  { id: "other", label: "other" },
  { id: "prefer-not-to-say", label: "prefer not to say" },
];

export default function ProfileSetupPage() {
  const router = useRouter();
  const supabase = createClient();

  const [name, setName] = useState("");
  const [age, setAge] = useState("");
  const [education, setEducation] = useState<EducationLevel | "">("");
  const [country, setCountry] = useState("");
  const [occupation, setOccupation] = useState("");
  const [busy, setBusy] = useState(false);
  const [navigating, setNavigating] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setError("name is required");
      return;
    }
    setBusy(true);
    setError(null);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setError("not authenticated");
        setBusy(false);
        return;
      }

      // upsert so the row is created if the signup trigger missed it
      const { error: upsertError } = await supabase
        .from("user_profiles")
        .upsert({
          user_id: user.id,
          display_name: name.trim(),
          age: age ? parseInt(age, 10) : null,
          education_level: education || null,
          country: country.trim() || null,
          occupation: occupation.trim() || null,
          profile_completed: true,
        });

      if (upsertError) {
        setError(upsertError.message);
        setBusy(false);
        return;
      }

      const { data: profile } = await supabase
        .from("user_profiles")
        .select("onboarded")
        .eq("user_id", user.id)
        .single();

      // Show the personalised loading overlay before navigating
      setNavigating(true);
      startTransition(() => {
        router.replace(profile?.onboarded ? "/capture" : "/onboarding");
      });
    } catch (err) {
      setError(err instanceof Error ? err.message : "something went wrong");
      setBusy(false);
    }
  }

  if (navigating) {
    return <LongLoadingOverlay name={name.trim()} zIndex={200} />;
  }

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-center p-8"
      style={{ background: "#000000" }}
    >
      <div className="w-full max-w-md">
        <p
          className="text-[10px] uppercase tracking-[0.4em] mb-4"
          style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
        >
          before you begin
        </p>
        <h1
          className="text-2xl mb-2"
          style={{ fontFamily: "var(--font-serif)", color: "#FFFFFF" }}
        >
          Tell us a little about yourself.
        </h1>
        <p
          className="text-sm mb-8"
          style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
        >
          This helps Asphodel understand your context. Most fields are optional.
        </p>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          {/* Name */}
          <div className="flex flex-col gap-1.5">
            <label
              className="text-[10px] uppercase tracking-[0.3em]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              name <span style={{ color: "#404040" }}>(required)</span>
            </label>
            <input
              type="text"
              placeholder="what should we call you?"
              value={name}
              onChange={(e) => setName(e.target.value)}
              required
              autoFocus
              className="void-input"
            />
          </div>

          {/* Age */}
          <div className="flex flex-col gap-1.5">
            <label
              className="text-[10px] uppercase tracking-[0.3em]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              age <span style={{ color: "#404040" }}>(optional)</span>
            </label>
            <input
              type="number"
              placeholder="your age"
              value={age}
              onChange={(e) => setAge(e.target.value)}
              min={10}
              max={120}
              className="void-input"
            />
          </div>

          {/* Education */}
          <div className="flex flex-col gap-1.5">
            <label
              className="text-[10px] uppercase tracking-[0.3em]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              education level <span style={{ color: "#404040" }}>(optional)</span>
            </label>
            <div className="flex flex-wrap gap-2">
              {EDUCATION_LEVELS.map((level) => (
                <button
                  key={level.id}
                  type="button"
                  onClick={() =>
                    setEducation(education === level.id ? "" : level.id)
                  }
                  className="text-[10px] px-3 py-1.5 rounded"
                  style={{
                    background:
                      education === level.id ? "#E8E8E8" : "transparent",
                    color: education === level.id ? "#000" : "#909090",
                    border: "1px solid #2A2A2A",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  {level.label}
                </button>
              ))}
            </div>
          </div>

          {/* Country */}
          <div className="flex flex-col gap-1.5">
            <label
              className="text-[10px] uppercase tracking-[0.3em]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              country <span style={{ color: "#404040" }}>(optional)</span>
            </label>
            <input
              type="text"
              placeholder="where are you based?"
              value={country}
              onChange={(e) => setCountry(e.target.value)}
              className="void-input"
            />
          </div>

          {/* Occupation */}
          <div className="flex flex-col gap-1.5">
            <label
              className="text-[10px] uppercase tracking-[0.3em]"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              occupation <span style={{ color: "#404040" }}>(optional)</span>
            </label>
            <input
              type="text"
              placeholder="student, engineer, writer..."
              value={occupation}
              onChange={(e) => setOccupation(e.target.value)}
              className="void-input"
            />
          </div>

          {error && (
            <p
              className="text-xs"
              style={{ color: "#F2B8B5", fontFamily: "var(--font-mono)" }}
            >
              {error}
            </p>
          )}

          <button
            type="submit"
            disabled={busy}
            className="void-button-primary w-full mt-2"
            style={{ opacity: busy ? 0.5 : 1 }}
          >
            {busy ? "..." : "continue"}
          </button>
        </form>
      </div>
    </main>
  );
}
