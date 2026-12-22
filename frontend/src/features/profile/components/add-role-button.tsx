"use client";

import { useRouter } from "next/navigation";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/common/confirm-action";
import { addMyRole } from "../actions";

export function AddRoleButton({ role, label, description }: { role: "owner" | "organization_representative"; label: string; description: string }) {
  const router = useRouter();
  return (
    <ConfirmAction
      trigger={<Button size="sm" variant="outline">{label}</Button>}
      title={label}
      description={description}
      confirmLabel="Turn on"
      action={() => addMyRole(role)}
      onSuccess={() => router.refresh()}
    />
  );
}
