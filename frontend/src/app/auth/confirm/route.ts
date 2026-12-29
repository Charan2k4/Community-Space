import { NextResponse, type NextRequest } from "next/server";
import type { EmailOtpType } from "@supabase/supabase-js";
import { createClient } from "@/lib/supabase/server";
import { RECOVERY_COOKIE, recoveryCookieOptions } from "@/lib/supabase/session-cookies";
import { ROUTES } from "@/lib/navigation";
import { safeNextPath } from "@/features/auth/schemas";

/**
 * Landing point for links in Supabase emails (sign-up verification, password
 * reset, email change). Supports both link styles:
 *   ?token_hash=...&type=signup|recovery|email  (recommended email template)
 *   ?code=...                                   (default PKCE link)
 *
 * A password-reset link does not sign the person in: its session is marked, and
 * is only accepted on the page where the new password is chosen.
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;
  const code = searchParams.get("code");
  const next = safeNextPath(searchParams.get("next"), "/dashboard");

  const supabase = await createClient();

  if (tokenHash && type) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (!error) return finish(type === "recovery");
  } else if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // `next` was set by requestPasswordReset(); nothing else links to that page.
    if (!error) return finish(next === ROUTES.updatePassword);
  }

  async function finish(isRecovery: boolean) {
    const response = NextResponse.redirect(new URL(isRecovery ? ROUTES.updatePassword : next, origin));
    if (!isRecovery) return response;
    const { data } = await supabase.auth.getClaims();
    if (!data?.claims.session_id) {
      await supabase.auth.signOut({ scope: "local" });
      return NextResponse.redirect(new URL("/login?error=link", origin));
    }
    response.cookies.set(RECOVERY_COOKIE, data.claims.session_id, recoveryCookieOptions);
    return response;
  }

  return NextResponse.redirect(new URL("/login?error=link", origin));
}
