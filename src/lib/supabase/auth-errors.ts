import type { User } from "@supabase/supabase-js";

interface SupabaseAuthErrorLike {
  __isAuthError?: boolean;
  code?: string;
  message?: string;
  status?: number;
}

function isSupabaseAuthError(error: unknown): error is SupabaseAuthErrorLike {
  return typeof error === "object" && error !== null && "__isAuthError" in error;
}

export function isRefreshTokenNotFoundError(error: unknown) {
  return (
    isSupabaseAuthError(error) &&
    error.code === "refresh_token_not_found" &&
    error.status === 400
  );
}

export function isAuthSessionMissingError(error: unknown) {
  return (
    isSupabaseAuthError(error) &&
    error.status === 400 &&
    error.message?.toLowerCase().includes("auth session missing")
  );
}

export function isMissingSessionAuthError(error: unknown) {
  return (
    isRefreshTokenNotFoundError(error) || isAuthSessionMissingError(error)
  );
}

interface SupabaseAuthClientLike {
  auth: {
    getUser: () => Promise<{
      data: { user: User | null };
      error: unknown;
    }>;
  };
}

export async function getUserOrNull(supabase: SupabaseAuthClientLike) {
  try {
    const {
      data: { user },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      if (isMissingSessionAuthError(error)) {
        return { user: null, error: null };
      }

      return { user: null, error };
    }

    return { user, error: null };
  } catch (error) {
    if (isMissingSessionAuthError(error)) {
      return { user: null, error: null };
    }

    return { user: null, error };
  }
}

export function getSessionExpiredMessage() {
  return "Your session expired. Log in again to continue.";
}

function getSupabaseAuthCookieBaseName() {
  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;

  if (!supabaseUrl) {
    return null;
  }

  try {
    const url = new URL(supabaseUrl);
    return `sb-${url.hostname.split(".")[0]}-auth-token`;
  } catch {
    return null;
  }
}

export function getSupabaseAuthCookieNames(cookieNames: string[]) {
  const baseName = getSupabaseAuthCookieBaseName();

  if (!baseName) {
    return [];
  }

  return cookieNames.filter(
    (name) =>
      name === baseName ||
      name.startsWith(`${baseName}.`) ||
      name.startsWith(`${baseName}-`)
  );
}
