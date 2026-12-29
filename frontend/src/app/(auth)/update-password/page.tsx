import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/common/form-alert";
import { UpdatePasswordForm } from "@/features/auth/components/update-password-form";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = { title: "Choose a new password" };

export default async function UpdatePasswordPage() {
  // The only page that accepts the temporary session of a reset link (see
  // lib/supabase/session-cookies.ts). getUser() asks the Auth server, so an ended session is refused.
  const supabase = await createClient();
  const { data } = await supabase.auth.getUser();
  const user = data.user;

  return (
    <div className="space-y-7">
      <div className="space-y-2">
        <h1 className="text-page">Choose a new password</h1>
        {user && <p className="text-muted-foreground">For {user.email}. You will be signed out on every device, then sign in with the new password.</p>}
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
