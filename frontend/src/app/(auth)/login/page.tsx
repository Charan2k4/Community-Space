import type { Metadata } from "next";
import Link from "next/link";
import { LoginForm } from "@/features/auth/components/login-form";
import { FormAlert } from "@/components/common/form-alert";
import { safeNextPath } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Sign in" };

const ERRORS: Record<string, string> = {
  link: "That link is invalid or has expired. Please sign in, or request a new link.",
};

export default async function LoginPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const next = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const errorKey = typeof sp.error === "string" ? sp.error : undefined;
  const registerHref = next ? `/register?next=${encodeURIComponent(next)}` : "/register";

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Welcome back</h1>
        <p className="text-muted-foreground">Sign in to request spaces, manage listings and track bookings.</p>
      </div>
      {errorKey && <FormAlert message={ERRORS[errorKey] ?? "Something went wrong. Please try again."} />}
      {sp.reset === "1" && <FormAlert tone="success" message="Password updated. Please sign in with your new password." />}
      <LoginForm next={next} />
      <p className="text-center text-sm text-muted-foreground">
        New here?{" "}
        <Link href={registerHref} className="font-medium text-primary hover:underline">
          Create a free account
        </Link>
      </p>
    </div>
  );
}
