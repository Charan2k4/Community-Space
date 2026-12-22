import type { Metadata } from "next";
import Link from "next/link";
import { Building2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessDenied } from "@/components/shared/access-denied";
import { EmptyState } from "@/components/shared/empty-state";
import { PageHeader } from "@/components/shared/page-header";
import { SpaceForm } from "@/features/spaces/components/space-form";
import { emptySpaceForm } from "@/features/spaces/form-defaults";
import { getManageableOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "List a space" };

export default async function NewSpacePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser("/dashboard/spaces/new");
  const isOwner = hasRole(user, "owner");
  const isOrgRep = hasRole(user, "organization_representative");
  if (!isOwner && !isOrgRep) {
    return (
      <AccessDenied
        title="Become a provider to list a space"
        description="Turn on space provider features from your profile. It takes one click and you keep your seeker access."
        action={
          <Button asChild size="lg">
            <Link href="/dashboard/profile#roles">Go to profile</Link>
          </Button>
        }
      />
    );
  }

  const orgs = (await getManageableOrganizations(user.id)).map((m) => ({ id: m.organization.id, name: m.organization.organization_name }));
  if (!isOwner && orgs.length === 0) {
    return (
      <div className="space-y-6">
        <PageHeader title="List a space" />
        <EmptyState
          icon={Building2}
          title="Create your organisation first"
          description="As an organisation representative, spaces are listed under an organisation you manage."
          action={
            <Button asChild>
              <Link href="/dashboard/organizations/new">Create organisation</Link>
            </Button>
          }
        />
      </div>
    );
  }

  const sp = await searchParams;
  const requestedOrg = typeof sp.organization === "string" ? orgs.find((o) => o.id === sp.organization)?.id : undefined;
  const defaultOrg = requestedOrg ?? (isOwner ? null : orgs[0].id);

  return (
    <div className="space-y-6">
      <PageHeader
        title="List a space"
        description="Start with the details below. After saving, you'll add photos and the times the space is open."
      />
      <SpaceForm mode="create" defaults={emptySpaceForm(defaultOrg)} organizations={orgs} canListPersonally={isOwner} />
    </div>
  );
}
