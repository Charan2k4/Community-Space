import type { Metadata } from "next";
import Link from "next/link";
import { CheckCircle2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/page-header";
import { AddRoleButton } from "@/features/profile/components/add-role-button";
import { ProfileForm } from "@/features/profile/components/profile-form";
import { ProfilePhotoUploader } from "@/features/profile/components/profile-photo-uploader";
import { hasRole, requireUser } from "@/lib/auth";
import { RoleBadges } from "@/components/common/role-badges";
import { ROLE_DESCRIPTIONS, ROLE_LABELS } from "@/lib/constants";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import type { AppRole } from "@/types/app";

export const metadata: Metadata = { title: PAGE_NAMES.profile };

const CAPABILITIES: { role: AppRole; addable?: "owner" | "organization_representative"; addLabel?: string; addText?: string }[] = [
  { role: "seeker" },
  {
    role: "owner",
    addable: "owner",
    addLabel: `Turn on ${ROLE_LABELS.owner}`,
    addText: "You'll be able to list spaces and receive booking requests. You keep all your seeker features.",
  },
  {
    role: "organization_representative",
    addable: "organization_representative",
    addLabel: `Turn on ${ROLE_LABELS.organization_representative}`,
    addText: "You'll be able to create organisation profiles and manage their spaces. Organisation details are shown publicly once a space is published.",
  },
];

export default async function ProfilePage() {
  const user = await requireUser(ROUTES.profile);

  return (
    <div className="space-y-8">
      <PageHeader title={PAGE_NAMES.profile} description="Your personal details and what you can do on the platform." />

      <Card>
        <CardHeader>
          <CardTitle className="text-base">Personal details</CardTitle>
        </CardHeader>
        <CardContent className="space-y-8">
          <ProfilePhotoUploader userId={user.id} name={user.fullName || user.email} photo={user.profilePhoto} />
          <ProfileForm
            email={user.email}
            defaults={{ fullName: user.fullName, phone: user.phone ?? "", generalLocation: user.generalLocation ?? "" }}
          />
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle>Password</CardTitle>
          <CardDescription>Changing it signs you out on every device. You then sign in with the new password.</CardDescription>
        </CardHeader>
        <CardContent>
          <Button asChild variant="outline">
            <Link href={ROUTES.updatePassword}>Change password</Link>
          </Button>
        </CardContent>
      </Card>

      <Card id="roles" className="scroll-mt-24">
        <CardHeader>
          <CardTitle className="text-base">Roles</CardTitle>
          <CardDescription>One account can do several things. Turn on the roles you need.</CardDescription>
          <RoleBadges roles={user.roles} className="pt-2" />
        </CardHeader>
        <CardContent>
          <ul className="divide-y">
            {CAPABILITIES.map((c) => {
              const active = hasRole(user, c.role);
              return (
                <li key={c.role} className="flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between">
                  <div className="space-y-0.5">
                    <p className="flex items-center gap-2 font-medium">
                      {ROLE_LABELS[c.role]}
                      {active && <CheckCircle2 className="size-4 text-success" aria-label="Active" />}
                    </p>
                    <p className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS[c.role]}</p>
                  </div>
                  {!active && c.addable && c.addLabel && c.addText && (
                    <AddRoleButton role={c.addable} label={c.addLabel} description={c.addText} />
                  )}
                </li>
              );
            })}
            {hasRole(user, "admin") && (
              <li className="py-4 last:pb-0">
                <p className="flex items-center gap-2 font-medium">
                  {ROLE_LABELS.admin} <CheckCircle2 className="size-4 text-success" aria-label="Active" />
                </p>
                <p className="text-sm text-muted-foreground">{ROLE_DESCRIPTIONS.admin}</p>
              </li>
            )}
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
