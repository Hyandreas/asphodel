"use client";

import { VoidAuthShell } from "@/components/void-auth-shell";
import { createClient } from "@/lib/supabase/client";
import {
  getPublicSupabaseConfigIssue,
  getSupabaseAuthErrorMessage,
} from "@/lib/supabase/public-auth-errors";
import { useState } from "react";

export default function SignupPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [success, setSuccess] = useState(false);
  const [loading, setLoading] = useState(false);
  const supabase = createClient();

  async function handleSignup(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);

    const configIssue = getPublicSupabaseConfigIssue();

    if (configIssue) {
      setError(configIssue);
      setLoading(false);
      return;
    }

    try {
      const { error } = await supabase.auth.signUp({
        email,
        password,
        options: {
          emailRedirectTo: `${window.location.origin}/auth/callback`,
        },
      });

      if (error) {
        setError(error.message);
        return;
      }

      setSuccess(true);
    } catch (error) {
      setError(getSupabaseAuthErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }

  if (success) {
    return (
      <VoidAuthShell
        description="you're in. confirm your email to get started."
        footerHref="/login"
        footerLabel="log in"
        footerText="already confirmed?"
      >
        <div className="rounded-[28px] border border-[#181818] bg-[rgba(255,255,255,0.015)] px-5 py-6">
          <p className="text-sm leading-7 text-[#E8E8E8]">
            check your email to confirm.
          </p>
        </div>
      </VoidAuthShell>
    );
  }

  return (
    <VoidAuthShell
      description="for people who think in fragments."
      footerHref="/login"
      footerLabel="log in"
      footerText="already have an account?"
    >
      <form onSubmit={handleSignup} className="flex flex-col gap-4">
        <input
          type="email"
          placeholder="email"
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          required
          className="void-input"
        />
        <input
          type="password"
          placeholder="password (min 6 chars)"
          value={password}
          onChange={(e) => setPassword(e.target.value)}
          required
          minLength={6}
          className="void-input"
        />

        {error && (
          <p className="text-xs leading-6" style={{ color: "#C0C0C0" }}>
            {error}
          </p>
        )}

        <button
          type="submit"
          disabled={loading}
          className="void-button-primary w-full"
          style={{ opacity: loading ? 0.5 : 1 }}
        >
          {loading ? "..." : "create account"}
        </button>
      </form>
    </VoidAuthShell>
  );
}
