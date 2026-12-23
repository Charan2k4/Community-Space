import type { Metadata } from "next";
import Link from "next/link";
import { Building2, ChevronRight, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { OrgVerificationBadge } from "@/components/common/status-badges";
import { getMyOrganizations } from "@/features/organizations/queries";
import { requireUser } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS, ORGANIZATION_TYPE_LABELS } from "@/lib/constants";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.organisations };

export default async function OrganizationsPage() {
  const user = await requireUser(ROUTES.organisations);
  const memberships = await getMyOrganizations(user.id);

  return (
    <div className="space-y-6">
      <PageHeader
        title={PAGE_NAMES.organisations}
        description="Organisations you belong to. Their spaces can be managed by owners, admins and space managers."
        actions={
          <Button asChild>
            <Link href={ROUTES.newOrganisation}>
              <Plus /> {PAGE_NAMES.registerOrganisation}
            </Link>
          </Button>
        }
      />
      {memberships.length === 0 ? (
        <EmptyState
          icon={Building2}
          title="You're not part of an organisation yet"
          description="Register your NGO, housing society, college or community group with this account, or ask an organisation admin to add you as a member."
          action={
            <Button asChild>
              <Link href={ROUTES.newOrganisation}>{PAGE_NAMES.registerOrganisation}</Link>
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
