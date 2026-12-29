import { NextResponse, type NextRequest } from "next/server";
import { isAuthRetryableFetchError } from "@supabase/supabase-js";
import { cookies } from "next/headers";
import { ROUTES, safeNextPath, withNext } from "@/lib/navigation";
import { createClient } from "@/lib/supabase/server";
import { isAuthCookie, RECOVERY_COOKIE } from "@/lib/supabase/session-cookies";

/**
 * Pages send people here when their browser still holds the cookies of a session
 * that has ended (signed out elsewhere, or the password was changed). Pages
 * cannot remove cookies themselves. A session that is still valid is left alone,
 * so a link to this address cannot sign anyone out.
 */
export async function GET(request: NextRequest) {
  const next = safeNextPath(request.nextUrl.searchParams.get("next"));
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getUser();
  if (data.user) return NextResponse.redirect(new URL(next, request.url));

  if (!isAuthRetryableFetchError(error)) {
    const store = await cookies();
    for (const { name } of store.getAll()) if (isAuthCookie(name) || name === RECOVERY_COOKIE) store.delete(name);
  }
  return NextResponse.redirect(new URL(withNext(ROUTES.login, next), request.url));
}
