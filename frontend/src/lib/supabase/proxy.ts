import { NextResponse, type NextRequest } from "next/server";
import { createServerClient } from "@supabase/ssr";
import type { Database } from "@/types/database.types";
import { env } from "@/lib/env";
import { resilientFetch } from "./resilient-fetch";
import { isRecoverySession, isRecoveryTooOld, RECOVERY_COOKIE } from "./session-cookies";
import { REQUESTED_PATH_HEADER, signedInAuthRedirect } from "@/lib/navigation";

/** Routes that need a signed-in user. Fine-grained checks happen on the server. */
const PROTECTED_PREFIXES = ["/dashboard", "/admin"];

/**
 * Refreshes the Supabase session cookie on every request and performs a fast
 * redirect for protected routes. This is a convenience only: pages, Server
 * Actions and RLS policies still authorize every request on their own.
 */
export async function updateSession(request: NextRequest) {
  // Layouts cannot see the address, so pages that send someone to sign-in read it from here.
  request.headers.set(REQUESTED_PATH_HEADER, request.nextUrl.pathname + request.nextUrl.search);
  let response = NextResponse.next({ request });

  const supabase = createServerClient<Database>(env.supabaseUrl, env.supabasePublishableKey, {
    global: { fetch: resilientFetch },
    cookies: {
      getAll() {
        return request.cookies.getAll();
      },
      setAll(cookiesToSet, headers) {
        for (const { name, value } of cookiesToSet) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of cookiesToSet) {
          response.cookies.set(name, value, options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) {
          response.headers.set(key, value);
        }
      },
    },
  });

  // Do not put code between createServerClient and getClaims(): it validates
  // (and if needed refreshes) the session.
  const { data } = await supabase.auth.getClaims();
  // A session made by a password-reset link only opens the "choose a new password"
  // page. Everywhere else the visitor counts as signed out.
  const isRecovery = isRecoverySession(data?.claims, request.cookies.get(RECOVERY_COOKIE)?.value);
  const isSignedIn = Boolean(data?.claims?.sub) && !isRecovery;
  if (isRecovery && isRecoveryTooOld(data?.claims)) {
    await supabase.auth.signOut({ scope: "local" });
    response.cookies.delete(RECOVERY_COOKIE);
  }

  const { pathname, search } = request.nextUrl;

  if (!isSignedIn && PROTECTED_PREFIXES.some((p) => pathname === p || pathname.startsWith(`${p}/`))) {
    const url = request.nextUrl.clone();
    url.pathname = "/login";
    url.search = `?next=${encodeURIComponent(pathname + search)}`;
    return redirectWithCookies(url, response);
  }

  if (pathname === "/explore" && request.nextUrl.searchParams.has("collection")) {
    // Old "?collection=" links applied hidden filters. Redirect them to the same
    // search with every filter written in the URL (and therefore visible).
    const [{ parseExploreParams }, { legacyCollectionHref }] = await Promise.all([
      import("@/features/discovery/search-params"),
      import("@/features/discovery/presets"),
    ]);
    const raw: Record<string, string[]> = {};
    for (const [key, value] of request.nextUrl.searchParams) (raw[key] ??= []).push(value);
    const target = legacyCollectionHref(parseExploreParams(raw));
    if (target) return redirectWithCookies(new URL(target, request.url), response);
  }

  if (isSignedIn) {
    // Signed-in visitors are sent to the authenticated version of what they asked
    // for (e.g. "Register an organisation" -> the organisation form) instead of
    // every auth page bouncing to the dashboard. Pages without a redirect render
    // an "already signed in" panel. Targets are same-site paths only.
    const target = signedInAuthRedirect(pathname, request.nextUrl.searchParams);
    if (target) return redirectWithCookies(new URL(target, request.url), response);
  }

  return response;
}

function redirectWithCookies(url: URL, from: NextResponse) {
  const redirect = NextResponse.redirect(url);
  for (const cookie of from.cookies.getAll()) redirect.cookies.set(cookie);
  return redirect;
}
