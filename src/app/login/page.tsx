"use client";

import { LongLoadingOverlay, primeLoading } from "@/components/long-loading-overlay";
import { VoidAuthShell } from "@/components/void-auth-shell";
import { createClient } from "@/lib/supabase/client";
import {
  getPublicSupabaseConfigIssue,
  getSupabaseAuthErrorMessage,
} from "@/lib/supabase/public-auth-errors";
import { useRouter } from "next/navigation";
import { startTransition, useEffect, useState } from "react";

export default function LoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [greetingName, setGreetingName] = useState<string | null>(null);
  const [isDesktop, setIsDesktop] = useState(false);
  const router = useRouter();
  const supabase = createClient();

  useEffect(() => {
    let active = true;

    void router.prefetch("/capture");

    async function detectDesktop() {
      if (!window.desktopShell) {
        return;
      }

      try {
        const desktop = await window.desktopShell.isDesktop();

        if (active) {
          setIsDesktop(desktop);
        }
      } catch {
        // Fall back to web behavior if the desktop bridge is unavailable.
      }
    }

    void detectDesktop();

    return () => {
      active = false;
    };
  }, [router]);

  async function handleLogin(e: React.FormEvent) {
    e.preventDefault();
    setLoading(true);
    setError(null);
    let navigating = false;

    const configIssue = getPublicSupabaseConfigIssue();

    if (configIssue) {
      setError(configIssue);
      setLoading(false);
      return;
    }

    try {
      const { data, error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(error.message);
        return;
      }

      let displayName: string | null = null;
      if (data.user) {
        const { data: profile } = await supabase
          .from("user_profiles")
          .select("display_name")
          .eq("user_id", data.user.id)
          .single();
        displayName = profile?.display_name ?? null;
      }

      setGreetingName(displayName);
      navigating = true;
      primeLoading(displayName);
      startTransition(() => {
        router.replace("/capture");
      });
    } catch (error) {
      setError(getSupabaseAuthErrorMessage(error));
    } finally {
      if (!navigating) {
        setLoading(false);
      }
    }
  }

  async function handleGoogleLogin() {
    if (isDesktop) {
      setError(
        "Google sign-in is not available in the desktop companion yet. Use email and password for now."
      );
      return;
    }

    setError(null);

    const configIssue = getPublicSupabaseConfigIssue();

    if (configIssue) {
      setError(configIssue);
      return;
    }

    try {
      await supabase.auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${window.location.origin}/auth/callback` },
      });
    } catch (error) {
      setError(getSupabaseAuthErrorMessage(error));
    }
  }

  return (
    <>
      {loading ? <LongLoadingOverlay name={greetingName} zIndex={200} /> : null}

      <VoidAuthShell
        description="your second brain."
        footerHref="/signup"
        footerLabel="sign up"
        footerText="no account?"
      >
        <form onSubmit={handleLogin} className="flex flex-col gap-4">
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
            placeholder="password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
            required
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
            style={{
              opacity: loading ? 0.5 : 1,
            }}
          >
            {loading ? "..." : "welcome home"}
          </button>
        </form>

        <button
          onClick={handleGoogleLogin}
          className="void-button-secondary mt-3 w-full"
          disabled={isDesktop || loading}
          style={{ opacity: isDesktop || loading ? 0.5 : 1 }}
        >
          continue with google
        </button>
      </VoidAuthShell>
    </>
  );
}
