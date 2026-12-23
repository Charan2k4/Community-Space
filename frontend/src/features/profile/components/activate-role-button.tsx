"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { addMyRole } from "../actions";

/**
 * One-click role activation used inside onboarding flows (e.g. List a Space).
 * The Server Action calls the add_my_role database function, which only
 * allows the owner and organisation representative roles. The page is then
 * refreshed so it re-renders with the new role read from the database.
 */
export function ActivateRoleButton({
  role,
  children,
  pendingLabel = "Turning on…",
  variant = "default",
  size = "lg",
  className,
}: {
  role: "owner" | "organization_representative";
  children: React.ReactNode;
  pendingLabel?: string;
  variant?: "default" | "outline" | "secondary";
  size?: "default" | "lg";
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      className={className}
      disabled={pending}
      onClick={() =>
        startTransition(async () => {
          const result = await addMyRole(role);
          if (!result.ok) {
            toast.error(result.error);
            return;
          }
          toast.success(result.message ?? "Your account has been updated.");
          router.refresh();
        })
      }
    >
      {pending && <Loader2 className="animate-spin" aria-hidden="true" />}
      {pending ? pendingLabel : children}
    </Button>
  );
}
