import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/features/auth/components/login-form";
import { SignedInNotice } from "@/features/auth/components/signed-in-notice";
import { FormAlert } from "@/components/common/form-alert";
import { safeNextPath } from "@/features/auth/schemas";
import { getSessionUser } from "@/lib/auth";
import { ACTION_LABELS, ROUTES, withNext } from "@/lib/navigation";

export const metadata: Metadata = { title: ACTION_LABELS.signIn };

const ERRORS: Record<string, string> = {
  link: "That link is invalid or has expired. Please sign in, or request a new link.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  // Signed-in visitors with a ?next= link are redirected by the proxy; anyone
  // else who is signed in sees their account options instead of the form.
  const user = await getSessionUser();
  if (user) return <SignedInNotice user={user} intent="login" />;

  const next = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const errorKey = typeof sp.error === "string" ? sp.error : undefined;
  const registerHref = next ? withNext(ROUTES.register, next) : ROUTES.register;

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="text-page">Welcome back</h1>
        <p className="text-muted-foreground">Sign in to request spaces, manage listings and track bookings.</p>
      </div>
      {errorKey && <FormAlert message={ERRORS[errorKey] ?? "Something went wrong. Please try again."} />}
      {sp.reset === "1" && <FormAlert tone="success" message="Password updated. Please sign in with your new password." />}
      <LoginForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href={registerHref} className="font-medium text-primary hover:underline">
          {ACTION_LABELS.createAccount}
        </Link>
      </p>
    </div>
  );
}
