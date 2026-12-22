"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2, Trash2, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Avatar, AvatarFallback } from "@/components/ui/avatar";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { ConfirmAction } from "@/components/shared/confirm-action";
import { FormAlert } from "@/components/shared/form-alert";
import { MEMBERSHIP_ROLE_DESCRIPTIONS, MEMBERSHIP_ROLE_LABELS } from "@/lib/constants";
import { initials } from "@/lib/format";
import type { MembershipRole } from "@/types/app";
import { addOrganizationMember, removeOrganizationMember, updateOrganizationMemberRole } from "../actions";
import type { OrganizationMemberRow } from "../queries";
import { MEMBERSHIP_ROLES } from "../schemas";

export function MembersManager({
  organizationId,
  members,
  myRole,
  myUserId,
}: {
  organizationId: string;
  members: OrganizationMemberRow[];
  myRole: MembershipRole;
  myUserId: string;
}) {
  const router = useRouter();
  const canManage = myRole === "owner" || myRole === "admin";
  // Only owners can grant or change owner/admin roles (enforced again in the database).
  const assignable = MEMBERSHIP_ROLES.filter((r) => myRole === "owner" || (r !== "owner" && r !== "admin"));
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<MembershipRole>("manager");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function add() {
    setError(null);
    startTransition(async () => {
      const r = await addOrganizationMember({ organizationId, email, role });
      if (!r.ok) return setError(r.error);
      toast.success(r.message);
      setEmail("");
      router.refresh();
    });
  }

  function changeRole(memberId: string, next: string) {
    startTransition(async () => {
      const r = await updateOrganizationMemberRole(organizationId, memberId, next);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  return (
    <div className="space-y-6">
      {canManage && (
        <div className="space-y-3 rounded-xl border bg-muted/30 p-4">
          <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_180px_auto] sm:items-end">
            <Field>
              <FieldLabel htmlFor="member-email">Add a member by email</FieldLabel>
              <Input id="member-email" type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="colleague@example.org" />
            </Field>
            <Field>
              <FieldLabel htmlFor="member-role">Role</FieldLabel>
              <Select value={role} onValueChange={(v) => setRole(v as MembershipRole)}>
                <SelectTrigger id="member-role" className="h-9 w-full">
                  <SelectValue />
                </SelectTrigger>
                <SelectContent>
                  {assignable.map((r) => (
                    <SelectItem key={r} value={r}>{MEMBERSHIP_ROLE_LABELS[r]}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>
            <Button onClick={add} disabled={pending || !email}>
              {pending ? <Loader2 className="animate-spin" /> : <UserPlus />} Add
            </Button>
          </div>
          <FieldDescription>
            They need an account on Community Space Bank first. {MEMBERSHIP_ROLE_LABELS[role]}: {MEMBERSHIP_ROLE_DESCRIPTIONS[role]}
          </FieldDescription>
          <FormAlert message={error} />
        </div>
      )}

      <ul className="divide-y rounded-xl border">
        {members.map((m) => {
          const isMe = m.userId === myUserId;
          const editable = canManage && !isMe && (myRole === "owner" || (m.role !== "owner" && m.role !== "admin"));
          return (
            <li key={m.id} className="flex flex-wrap items-center gap-3 p-3 sm:flex-nowrap">
              <Avatar className="size-9">
                <AvatarFallback>{initials(m.fullName)}</AvatarFallback>
              </Avatar>
              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium">
                  {m.fullName} {isMe && <span className="text-muted-foreground">(you)</span>}
                </p>
                {m.email && <p className="truncate text-xs text-muted-foreground">{m.email}</p>}
              </div>
              {editable ? (
                <Select value={m.role} onValueChange={(v) => changeRole(m.id, v)} disabled={pending}>
                  <SelectTrigger className="h-8 w-40" aria-label={`Role for ${m.fullName}`}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {assignable.map((r) => (
                      <SelectItem key={r} value={r}>{MEMBERSHIP_ROLE_LABELS[r]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              ) : (
                <span className="text-sm text-muted-foreground">{MEMBERSHIP_ROLE_LABELS[m.role]}</span>
              )}
              {(editable || (isMe && m.role !== "owner")) && (
                <ConfirmAction
                  trigger={
                    <Button size="icon-sm" variant="ghost" className="text-muted-foreground hover:text-destructive" aria-label={isMe ? "Leave organisation" : `Remove ${m.fullName}`}>
                      <Trash2 />
                    </Button>
                  }
                  title={isMe ? "Leave this organisation?" : `Remove ${m.fullName}?`}
                  description={isMe ? "You'll lose access to its spaces and bookings." : "They will lose access to the organisation's spaces and bookings."}
                  confirmLabel={isMe ? "Leave" : "Remove"}
                  destructive
                  action={() => removeOrganizationMember(organizationId, m.id)}
                  onSuccess={() => (isMe ? router.push("/dashboard/organizations") : router.refresh())}
                />
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
