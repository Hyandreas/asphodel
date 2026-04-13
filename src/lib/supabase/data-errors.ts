import {
  getSessionExpiredMessage,
  isMissingSessionAuthError,
} from "@/lib/supabase/auth-errors";

interface SupabaseDataErrorLike {
  code?: string;
  message?: string;
}

function isSupabaseDataError(error: unknown): error is SupabaseDataErrorLike {
  return typeof error === "object" && error !== null;
}

function isMissingTableError(error: SupabaseDataErrorLike) {
  const message = error.message?.toLowerCase();

  return (
    error.code === "42P01" ||
    error.code === "PGRST205" ||
    message?.includes("does not exist") ||
    message?.includes("schema cache")
  );
}

function isMissingPolicyError(error: SupabaseDataErrorLike) {
  const message = error.message?.toLowerCase();

  return error.code === "42501" || message?.includes("row-level security");
}

export function getSupabaseDataErrorMessage(
  error: unknown,
  fallback: string
) {
  if (!error) {
    return fallback;
  }

  if (isMissingSessionAuthError(error)) {
    return getSessionExpiredMessage();
  }

  if (isSupabaseDataError(error)) {
    if (isMissingTableError(error)) {
      return "The Supabase tables are missing. Run `supabase-schema.sql` in the Supabase SQL Editor, then try again.";
    }

    if (isMissingPolicyError(error)) {
      return "Supabase blocked this request. Run `supabase-schema.sql` so the notes policies exist for signed-in users.";
    }

    if (error.message) {
      return error.message;
    }
  }

  if (error instanceof Error && error.message) {
    return error.message;
  }

  return fallback;
}
