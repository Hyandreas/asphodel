import {
  getSessionExpiredMessage,
  isMissingSessionAuthError,
} from "@/lib/supabase/auth-errors";

function getPublicSupabaseUrlIssue() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) {
    return "Missing NEXT_PUBLIC_SUPABASE_URL in .env.local.";
  }

  try {
    const url = new URL(supabaseUrl);

    if (url.hostname === "supabase.com" || url.hostname === "www.supabase.com") {
      return "NEXT_PUBLIC_SUPABASE_URL should be your project URL like https://<project-ref>.supabase.co, not https://supabase.com.";
    }
  } catch {
    return "NEXT_PUBLIC_SUPABASE_URL is not a valid URL.";
  }

  return null;
}

function getAnonKeyIssue() {
  const anonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

  if (!anonKey) {
    return "Missing NEXT_PUBLIC_SUPABASE_ANON_KEY in .env.local.";
  }

  if (anonKey.startsWith("sb_secret_")) {
    return "NEXT_PUBLIC_SUPABASE_ANON_KEY should use your public anon or publishable key, not a secret key.";
  }

  return null;
}

export function getPublicSupabaseConfigIssue() {
  return getPublicSupabaseUrlIssue() ?? getAnonKeyIssue();
}

export function getSupabaseAuthErrorMessage(error: unknown) {
  const configIssue = getPublicSupabaseConfigIssue();

  if (configIssue) {
    return configIssue;
  }

  if (isMissingSessionAuthError(error)) {
    return getSessionExpiredMessage();
  }

  if (error instanceof Error) {
    if (error.message === "Failed to fetch") {
      return "Could not reach Supabase. Double-check your project URL and public anon key in .env.local, then restart `npm run dev`.";
    }

    return error.message;
  }

  return "Something went wrong while talking to Supabase.";
}
