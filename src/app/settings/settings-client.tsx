"use client";

import { useState } from "react";
import { createClient } from "@/lib/supabase/client";
import type { EducationLevel, UserProfile } from "@/lib/types";

type StripePlan = "monthly" | "yearly" | "student";

const STRIPE_PLANS: Array<{ id: StripePlan; label: string; price: string }> = [
  { id: "monthly", label: "Monthly", price: "$7 / mo" },
  { id: "yearly", label: "Yearly", price: "$48 / yr" },
  { id: "student", label: "Student (.edu)", price: "$4 / mo" },
];

const EDUCATION_LEVELS: Array<{ id: EducationLevel; label: string }> = [
  { id: "high-school", label: "high school" },
  { id: "undergraduate", label: "undergraduate" },
  { id: "postgraduate", label: "postgraduate / grad school" },
  { id: "vocational", label: "vocational / trade" },
  { id: "other", label: "other" },
  { id: "prefer-not-to-say", label: "prefer not to say" },
];

interface SettingsClientProps {
  profile: UserProfile | null;
}

export function SettingsClient({ profile }: SettingsClientProps) {
  const supabase = createClient();

  // Profile state
  const [name, setName] = useState(profile?.display_name ?? "");
  const [age, setAge] = useState(profile?.age?.toString() ?? "");
  const [education, setEducation] = useState<EducationLevel | "">(
    profile?.education_level ?? ""
  );
  const [country, setCountry] = useState(profile?.country ?? "");
  const [occupation, setOccupation] = useState(profile?.occupation ?? "");
  const [profileBusy, setProfileBusy] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [profileSaved, setProfileSaved] = useState(false);

  // Preferences state
  const [autoClearing, setAutoClearing] = useState(profile?.auto_clear_enabled ?? true);
  const [fieldAmbience, setFieldAmbience] = useState(profile?.field_ambience ?? false);
  const [prefBusy, setPrefBusy] = useState(false);
  const [prefSaved, setPrefSaved] = useState(false);

  async function handlePrefToggle(key: "auto_clear_enabled" | "field_ambience", value: boolean) {
    if (key === "auto_clear_enabled") setAutoClearing(value);
    else setFieldAmbience(value);
    setPrefBusy(true);
    setPrefSaved(false);
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;
      await supabase.from("user_profiles").update({ [key]: value }).eq("user_id", user.id);
      setPrefSaved(true);
      setTimeout(() => setPrefSaved(false), 2000);
    } finally {
      setPrefBusy(false);
    }
  }

  // Billing state
  const [billingBusy, setBillingBusy] = useState<StripePlan | null>(null);
  const [billingError, setBillingError] = useState<string | null>(null);

  async function handleProfileSave(e: React.FormEvent) {
    e.preventDefault();
    if (!name.trim()) {
      setProfileError("name is required");
      return;
    }
    setProfileBusy(true);
    setProfileError(null);
    setProfileSaved(false);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        setProfileError("not authenticated");
        setProfileBusy(false);
        return;
      }

      const { error } = await supabase
        .from("user_profiles")
        .update({
          display_name: name.trim(),
          age: age ? parseInt(age, 10) : null,
          education_level: education || null,
          country: country.trim() || null,
          occupation: occupation.trim() || null,
          profile_completed: true,
        })
        .eq("user_id", user.id);

      if (error) {
        setProfileError(error.message);
      } else {
        setProfileSaved(true);
      }
    } catch (err) {
      setProfileError(err instanceof Error ? err.message : "something went wrong");
    } finally {
      setProfileBusy(false);
    }
  }

  async function startCheckout(plan: StripePlan) {
    setBillingBusy(plan);
    setBillingError(null);
    try {
      const res = await fetch("/api/billing/checkout", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ plan }),
      });
      const json = await res.json();
      if (!res.ok || !json.url) {
        throw new Error(json.error || "Checkout failed.");
      }
      window.location.href = json.url;
    } catch (err) {
      setBillingError(err instanceof Error ? err.message : "Checkout failed.");
      setBillingBusy(null);
    }
  }

  return (
    <main
      className="min-h-screen flex flex-col items-center justify-start p-8 pt-16"
      style={{ background: "#000000" }}
    >
      <div className="w-full max-w-md flex flex-col gap-14">
        {/* ── Profile section ── */}
        <section>
          <p
            className="text-[10px] uppercase tracking-[0.4em] mb-4"
            style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
          >
            profile
          </p>
          <h2
            className="text-2xl mb-6"
            style={{ fontFamily: "var(--font-serif)", color: "#FFFFFF" }}
          >
            Your details
          </h2>

          <form onSubmit={handleProfileSave} className="flex flex-col gap-4">
            {/* Name */}
            <div className="flex flex-col gap-1.5">
              <label
                className="text-[10px] uppercase tracking-[0.3em]"
                style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
              >
                name
              </label>
              <input
                type="text"
                placeholder="what should we call you?"
                value={name}
                onChange={(e) => setName(e.target.value)}
                required
                className="void-input"
              />
            </div>

            {/* Age */}
            <div className="flex flex-col gap-1.5">
              <label
                className="text-[10px] uppercase tracking-[0.3em]"
                style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
              >
                age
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
                education level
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
                country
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
                occupation
              </label>
              <input
                type="text"
                placeholder="student, engineer, writer..."
                value={occupation}
                onChange={(e) => setOccupation(e.target.value)}
                className="void-input"
              />
            </div>

            {profileError && (
              <p
                className="text-xs"
                style={{ color: "#F2B8B5", fontFamily: "var(--font-mono)" }}
              >
                {profileError}
              </p>
            )}

            {profileSaved && (
              <p
                className="text-xs"
                style={{ color: "#90A890", fontFamily: "var(--font-mono)" }}
              >
                saved.
              </p>
            )}

            <button
              type="submit"
              disabled={profileBusy}
              className="void-button-primary w-full"
              style={{ opacity: profileBusy ? 0.5 : 1 }}
            >
              {profileBusy ? "..." : "save changes"}
            </button>
          </form>
        </section>

        {/* ── Preferences section ── */}
        <section>
          <p
            className="text-[10px] uppercase tracking-[0.4em] mb-4"
            style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
          >
            preferences
          </p>

          <div className="flex flex-col gap-4">
            {/* Auto-clearing toggle */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <p style={{ color: "#E8E8E8", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
                  auto-clearing
                </p>
                <p
                  className="mt-1"
                  style={{ color: "#565656", fontFamily: "var(--font-mono)", fontSize: "11px", lineHeight: 1.6 }}
                >
                  notes untouched for 30 days are prompted to distill and archive. after 37 days they auto-distill.
                </p>
              </div>
              <button
                type="button"
                disabled={prefBusy}
                onClick={() => handlePrefToggle("auto_clear_enabled", !autoClearing)}
                style={{
                  flexShrink: 0,
                  width: "36px",
                  height: "20px",
                  borderRadius: "10px",
                  border: "none",
                  background: autoClearing ? "#3A4A6B" : "#2A2A2A",
                  position: "relative",
                  cursor: prefBusy ? "not-allowed" : "pointer",
                  transition: "background 200ms ease",
                }}
                aria-pressed={autoClearing}
              >
                <span
                  style={{
                    position: "absolute",
                    top: "3px",
                    left: autoClearing ? "19px" : "3px",
                    width: "14px",
                    height: "14px",
                    borderRadius: "999px",
                    background: "#E8E8E8",
                    transition: "left 200ms ease",
                  }}
                />
              </button>
            </div>

            {/* Field ambience toggle */}
            <div className="flex items-start justify-between gap-4">
              <div>
                <p style={{ color: "#E8E8E8", fontFamily: "var(--font-mono)", fontSize: "13px" }}>
                  field ambience
                </p>
                <p
                  className="mt-1"
                  style={{ color: "#565656", fontFamily: "var(--font-mono)", fontSize: "11px", lineHeight: 1.6 }}
                >
                  very low distant wind sound while in capture mode. max 15% volume.
                </p>
              </div>
              <button
                type="button"
                disabled={prefBusy}
                onClick={() => handlePrefToggle("field_ambience", !fieldAmbience)}
                style={{
                  flexShrink: 0,
                  width: "36px",
                  height: "20px",
                  borderRadius: "10px",
                  border: "none",
                  background: fieldAmbience ? "#3A4A6B" : "#2A2A2A",
                  position: "relative",
                  cursor: prefBusy ? "not-allowed" : "pointer",
                  transition: "background 200ms ease",
                }}
                aria-pressed={fieldAmbience}
              >
                <span
                  style={{
                    position: "absolute",
                    top: "3px",
                    left: fieldAmbience ? "19px" : "3px",
                    width: "14px",
                    height: "14px",
                    borderRadius: "999px",
                    background: "#E8E8E8",
                    transition: "left 200ms ease",
                  }}
                />
              </button>
            </div>
          </div>

          {prefSaved && (
            <p
              className="mt-3 text-xs"
              style={{ color: "#90A890", fontFamily: "var(--font-mono)" }}
            >
              saved.
            </p>
          )}
        </section>

        {/* ── Billing section ── */}
        {profile?.plan !== "paid" && (
          <section>
            <p
              className="text-[10px] uppercase tracking-[0.4em] mb-4"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              billing
            </p>
            <h2
              className="text-2xl mb-6"
              style={{ fontFamily: "var(--font-serif)", color: "#FFFFFF" }}
            >
              Upgrade to paid
            </h2>

            <div className="flex flex-col gap-3">
              {STRIPE_PLANS.map((plan) => (
                <button
                  key={plan.id}
                  onClick={() => startCheckout(plan.id)}
                  disabled={billingBusy !== null}
                  className="flex items-center justify-between rounded-xl px-4 py-3 disabled:opacity-50"
                  style={{
                    border: "1px solid #2A2A2A",
                    color: "#E8E8E8",
                    fontFamily: "var(--font-mono)",
                  }}
                >
                  <span>{plan.label}</span>
                  <span style={{ color: "#909090" }}>{plan.price}</span>
                </button>
              ))}
            </div>

            {billingError && (
              <p
                className="mt-4 text-xs"
                style={{ color: "#F2B8B5", fontFamily: "var(--font-mono)" }}
              >
                {billingError}
              </p>
            )}
          </section>
        )}

        {profile?.plan === "paid" && (
          <section>
            <p
              className="text-[10px] uppercase tracking-[0.4em] mb-2"
              style={{ color: "#565656", fontFamily: "var(--font-mono)" }}
            >
              billing
            </p>
            <p
              className="text-sm"
              style={{ color: "#909090", fontFamily: "var(--font-mono)" }}
            >
              you&apos;re on the paid plan.
            </p>
          </section>
        )}
      </div>
    </main>
  );
}
