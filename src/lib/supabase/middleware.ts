import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import {
  getSupabaseAuthCookieNames,
  isMissingSessionAuthError,
} from "@/lib/supabase/auth-errors";

function clearSupabaseAuthCookies(
  request: NextRequest,
  response: NextResponse
) {
  const cookieNames = getSupabaseAuthCookieNames(
    request.cookies.getAll().map(({ name }) => name)
  );

  cookieNames.forEach((name) => {
    response.cookies.set(name, "", {
      maxAge: 0,
      path: "/",
    });
  });

  return response;
}

function buildSignedOutResponse(request: NextRequest, redirectToLogin: boolean) {
  const response = redirectToLogin
    ? NextResponse.redirect(new URL("/login", request.url))
    : NextResponse.next({ request });

  return clearSupabaseAuthCookies(request, response);
}

export async function updateSession(request: NextRequest) {
  let supabaseResponse = NextResponse.next({ request });

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return request.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value }) =>
            request.cookies.set(name, value)
          );
          supabaseResponse = NextResponse.next({ request });
          cookiesToSet.forEach(({ name, value, options }) =>
            supabaseResponse.cookies.set(name, value, options)
          );
        },
      },
    }
  );

  // Redirect unauthenticated users to login, except for public routes
  const publicRoutes = ["/login", "/signup", "/auth/callback"];
  const isPublicRoute = publicRoutes.some((route) =>
    request.nextUrl.pathname.startsWith(route)
  );

  // Routes that bypass the profile-completion gate
  const profileGateExempt = [
    "/login",
    "/signup",
    "/auth/callback",
    "/profile-setup",
    "/share",
  ];

  let user = null;

  try {
    const {
      data: { user: currentUser },
      error,
    } = await supabase.auth.getUser();

    if (error) {
      if (isMissingSessionAuthError(error)) {
        return buildSignedOutResponse(request, !isPublicRoute);
      }

      throw error;
    }

    user = currentUser;
  } catch (error) {
    if (isMissingSessionAuthError(error)) {
      return buildSignedOutResponse(request, !isPublicRoute);
    }

    throw error;
  }

  if (!user && !isPublicRoute) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    return NextResponse.redirect(url);
  }

  // Gate: authenticated users who haven't completed their profile
  // are redirected to /profile-setup before accessing any main app route.
  const pathname = request.nextUrl.pathname;
  const isApiRoute = pathname.startsWith("/api");
  const needsProfileGate =
    user !== null &&
    !isApiRoute &&
    !profileGateExempt.some((r) => pathname.startsWith(r));

  if (needsProfileGate && user) {
    const { data: profile } = await supabase
      .from("user_profiles")
      .select("profile_completed")
      .eq("user_id", user.id)
      .single();

    if (!profile?.profile_completed) {
      const url = request.nextUrl.clone();
      url.pathname = "/profile-setup";
      return NextResponse.redirect(url);
    }
  }

  return supabaseResponse;
}
