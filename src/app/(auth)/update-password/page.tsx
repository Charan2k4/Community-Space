import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/shared/form-alert";
import { UpdatePasswordForm } from "@/features/auth/components/update-password-form";
import { getSessionUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function UpdatePasswordPage() {
  // The reset link (via /auth/confirm) signs the user in before landing here.
  const user = await getSessionUser();

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">Choose a new password</h1>
        {user && <p className="text-muted-foreground">Updating the password for {user.email}.</p>}
      </div>
      {user ? (
        <UpdatePasswordForm />
      ) : (
        <div className="space-y-4">
          <FormAlert message="Your reset link is invalid or has expired." />
          <Button asChild className="w-full">
            <Link href="/forgot-password">Request a new link</Link>
          </Button>
        </div>
      )}
    </div>
  );
}
