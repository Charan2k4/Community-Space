import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { SpaceForm } from "@/features/spaces/components/space-form";
import { ListSpaceOnboarding } from "@/features/spaces/components/list-space-onboarding";
import { getDisabledTaxonomy } from "@/features/spaces/queries";
import { CATEGORIES } from "@/features/spaces/schemas";
import { emptySpaceForm } from "@/features/spaces/form-defaults";
import { getManageableOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.listSpace };

/**
 * List a Space. Every "List a Space" link in the app leads here for signed-in
 * users (see listSpaceHref). Accounts that cannot list yet get an onboarding
 * step instead of an access-denied page; the database still enforces roles.
 */
export default async function NewSpacePage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(ROUTES.newSpace);
  const isOwner = hasRole(user, "owner");
  const isOrgRep = hasRole(user, "organization_representative");
  if (!isOwner && !isOrgRep) {
    return <ListSpaceOnboarding reason="no-role" />;
  }

  const orgs = (await getManageableOrganizations(user.id)).map((m) => ({ id: m.organization.id, name: m.organization.organization_name }));
  if (!isOwner && orgs.length === 0) {
    return <ListSpaceOnboarding reason="needs-organisation" />;
  }

  const sp = await searchParams;
  const requestedOrg = typeof sp.organization === "string" ? orgs.find((o) => o.id === sp.organization)?.id : undefined;
  const disabled = await getDisabledTaxonomy();
  const defaults = emptySpaceForm(requestedOrg ?? (isOwner ? null : orgs[0].id));
  // Start from a space type that is still offered.
  defaults.details.category = CATEGORIES.find((c) => !disabled.categories.includes(c)) ?? defaults.details.category;

  return (
    <div className="space-y-8">
      <PageHeader
        title={PAGE_NAMES.listSpace}
        description="Start with the details below. Next you'll add photos and opening times, then submit the listing for approval."
      />
      <SpaceForm mode="create" defaults={defaults} organizations={orgs} disabled={disabled} canListPersonally={isOwner} />
    </div>
  );
}
