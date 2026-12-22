"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { deleteOrganization } from "../actions";

export function DeleteOrganizationButton({ organizationId, disabled }: { organizationId: string; disabled: boolean }) {
  const router = useRouter();
  if (disabled) {
    return (
      <Button variant="destructive" disabled>
        Delete organisation
      </Button>
    );
  }
  return (
    <ConfirmAction
      trigger={<Button variant="destructive">Delete organisation</Button>}
      title="Delete this organisation?"
      description="All memberships will be removed. This can't be undone."
      confirmLabel="Delete"
      destructive
      action={() => deleteOrganization(organizationId)}
      onSuccess={() => {
        router.push("/dashboard/organizations");
        router.refresh();
      }}
    />
  );
}
