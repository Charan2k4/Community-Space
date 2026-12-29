"use server";

import { cookies, headers } from "next/headers";
import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { createClient } from "@/lib/supabase/server";
import { isAuthCookie, RECOVERY_COOKIE } from "@/lib/supabase/session-cookies";
import { env } from "@/lib/env";
import { defaultNextForSignupRole, ROUTES } from "@/lib/navigation";
import { fail, failFromZod, ok, type ActionResult } from "@/lib/action-result";
import {
  forgotPasswordSchema,
  loginSchema,
  registerSchema,
  safeNextPath,
  updatePasswordSchema,
  type ForgotPasswordInput,
  type LoginInput,
  type RegisterInput,
  type UpdatePasswordInput,
} from "./schemas";

async function siteOrigin(): Promise<string> {
  const h = await headers();
  const origin = h.get("origin");
  return origin && /^https?:\/\//.test(origin) ? origin : env.siteUrl;
}

/** `error.code` is empty when the Auth server could not be reached (status 0) or was overloaded (5xx). */
function authErrorMessage(error: { code?: string; status?: number; name: string; message: string }, fallback: string): string {
  switch (error.code) {
    case "invalid_credentials":
      return "Incorrect email or password.";
    case "email_not_confirmed":
      return "Please confirm your email address first. Check your inbox for the verification link.";
    case "user_already_exists":
    case "email_exists":
      return "An account with this email already exists. Try signing in instead.";
    case "weak_password":
      return "Please choose a stronger password.";
    case "over_email_send_rate_limit":
    case "over_request_rate_limit":
      return "Too many attempts. Please wait a few minutes and try again.";
    case "signup_disabled":
      return "New registrations are currently disabled.";
    case "same_password":
      return "Your new password must be different from the old one.";
    default:
      // Unexpected: keep the reason in the server log (it holds no password or email).
      console.error("[auth]", error.name, error.status, error.code, error.message);
      if (error.status === 429) return "Too many attempts. Please wait a few minutes and try again.";
      if (error.status === 0 || (error.status ?? 0) >= 500) {
        return "We could not reach the sign-in service. Please check your connection and try again in a moment.";
      }
      return fallback;
  }
}

export async function signIn(input: LoginInput, next?: string): Promise<ActionResult> {
  const parsed = loginSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) return fail(authErrorMessage(error, "We could not sign you in. Please try again."));
  // The new session replaces one left over from an unfinished password reset.
  (await cookies()).delete(RECOVERY_COOKIE);

  revalidatePath("/", "layout");
  redirect(safeNextPath(next));
}

export async function signUp(input: RegisterInput, next?: string): Promise<ActionResult<{ needsConfirmation: boolean }>> {
  const parsed = registerSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);
  const { email, password, fullName, phone, signupRole } = parsed.data;

  const supabase = await createClient();
  const origin = await siteOrigin();
  // Owners continue to the listing form and representatives to the organisation
  // form after confirming, unless the link they came from asked for a page.
  const destination = safeNextPath(next, defaultNextForSignupRole(signupRole));
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: {
      emailRedirectTo: `${origin}/auth/confirm?next=${encodeURIComponent(destination)}`,
      // Read by the on_auth_user_created trigger; admin is never accepted there.
      data: { full_name: fullName, phone: phone || null, signup_role: signupRole },
    },
  });
  if (error) return fail(authErrorMessage(error, "We could not create your account. Please try again."));

  // With email confirmation on, Supabase returns a user with no identities when
  // the address is already registered (to avoid revealing which emails exist).
  if (data.user && data.user.identities && data.user.identities.length === 0) {
    return ok({ needsConfirmation: true }, "If this email is not registered yet, you will receive a verification link.");
  }

  if (data.session) {
    revalidatePath("/", "layout");
    redirect(destination === ROUTES.dashboard ? `${ROUTES.dashboard}?welcome=1` : destination);
  }
  return ok({ needsConfirmation: true }, "Check your inbox to verify your email address.");
}

/**
 * Removes this browser's authentication cookies. Supabase does this itself after
 * a successful sign-out, but keeps them when its server cannot be reached.
 */
async function clearAuthCookies() {
  const store = await cookies();
  for (const { name } of store.getAll()) if (isAuthCookie(name) || name === RECOVERY_COOKIE) store.delete(name);
}

/**
 * Ends the Supabase session on the server and in this browser, then returns to
 * the homepage. Usable as a form action, so the dashboard and footer
 * sign-out buttons work even before the page's JavaScript has loaded.
 */
export async function signOut(): Promise<void> {
  const supabase = await createClient();
  // scope "local": end this browser's session only, not the user's other devices.
  const { error } = await supabase.auth.signOut({ scope: "local" });
  if (error) console.error("[signOut]", error.message);
  await clearAuthCookies();
  revalidatePath("/", "layout");
  redirect(ROUTES.home);
}

export async function requestPasswordReset(input: ForgotPasswordInput): Promise<ActionResult> {
  const parsed = forgotPasswordSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const origin = await siteOrigin();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${origin}/auth/confirm?next=/update-password`,
  });
  // These say nothing about whether the account exists; saying "a link is on its way" would be wrong.
  if (error && (error.status === 429 || error.status === 0 || (error.status ?? 0) >= 500)) {
    return fail(authErrorMessage(error, "We could not send the email. Please try again."));
  }
  // Any other refusal only happens for existing accounts, so visitors must not see it. The server log keeps the reason.
  if (error) console.error("[auth] reset email not sent:", error.status, error.code);
  // Same answer whether or not the account exists.
  return ok(null, "If an account exists for that email, a reset link is on its way.");
}

/**
 * Saves the new password, then ends every session of the account, on this and
 * all other devices. The person signs in again with the new password.
 */
export async function updatePassword(input: UpdatePasswordInput): Promise<ActionResult> {
  const parsed = updatePasswordSchema.safeParse(input);
  if (!parsed.success) return failFromZod(parsed.error);

  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  if (!data?.claims?.sub) return fail("Your reset link has expired. Please request a new one.");

  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return fail(authErrorMessage(error, "We could not update your password."));

  const { error: signOutError } = await supabase.auth.signOut({ scope: "global" });
  if (signOutError) console.error("[updatePassword] sign-out", signOutError.message);
  await clearAuthCookies();
  revalidatePath("/", "layout");
  redirect(`${ROUTES.login}?reset=1`);
}
