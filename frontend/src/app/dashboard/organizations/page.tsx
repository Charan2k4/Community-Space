import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { OrgVerificationBadge } from "@/components/common/status-badges";
import { getMyOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS, ORGANIZATION_TYPE_LABELS } from "@/lib/constants";

export const metadata: Metadata = { title: "Organisations" };

export default async function OrganizationsPage() {
  const user = await requireUser("/dashboard/organizations");
  const memberships = await getMyOrganizations(user.id);
  const canCreate = hasRole(user, "organization_representative");

  return (
    <div className="space-y-6">
      <PageHeader
        title="Organisations"
        description="Organisations you belong to. Their spaces can be managed by owners, admins and space managers."
        actions={
          canCreate && (
            <Button asChild>
              <Link href="/dashboard/organizations/new">
                <Plus /> New organisation
              </Link>
            </Button>
          )
        }
      />
      {memberships.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="You're not part of an organisation yet"
          description={
            canCreate
              ? "Create a profile for your NGO, housing society, college or community group."
              : "Turn on the organisation representative role in your profile to create one, or ask an organisation admin to add you."
          }
          action={
            <Button asChild>
              <Link href={canCreate ? "/dashboard/organizations/new" : "/dashboard/profile#roles"}>
                {canCreate ? "Create organisation" : "Go to profile"}
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="space-y-2.5">
          {memberships.map(({ organization: o, role }) => (
            <li key={o.id}>
              <Link
                href={`/dashboard/organizations/${o.id}`}
                className="group flex items-center gap-4 rounded-xl border bg-card p-4 transition-colors hover:border-primary/40"
              >
                <div className="grid size-11 shrink-0 place-items-center rounded-xl bg-accent text-accent-foreground">
                  <Building2 className="size-5" aria-hidden="true" />
                </div>
                <div className="min-w-0 flex-1">
                  <p className="truncate font-medium">{o.organization_name}</p>
                  <p className="text-sm text-muted-foreground">
                    {ORGANIZATION_TYPE_LABELS[o.organization_type]} · Your role: {MEMBERSHIP_ROLE_LABELS[role]}
                  </p>
                </div>
                <OrgVerificationBadge status={o.verification_status} />
                <ChevronRight className="size-5 text-muted-foreground" aria-hidden="true" />
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
