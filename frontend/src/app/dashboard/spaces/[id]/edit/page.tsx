import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SpaceForm } from "@/features/spaces/components/space-form";
import { spaceToForm } from "@/features/spaces/form-defaults";
import { getDisabledTaxonomy, getManagedSpace, getSpaceLocation } from "@/features/spaces/queries";
import { getManageableOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";
import type { SpaceWomenFeatures } from "@/types/app";

export const metadata: Metadata = { title: "Edit space" };

export default async function EditSpacePage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}/edit`);
  const space = await getManagedSpace(id, user);
  if (!space) notFound();
  if (space.listing_status === "archived") {
    return <p className="text-sm text-muted-foreground">Archived listings can&apos;t be edited.</p>;
  }

  const women = (Array.isArray(space.women) ? space.women[0] : space.women) as SpaceWomenFeatures | null;
  const [location, manageable, disabled] = await Promise.all([
    getSpaceLocation(space.id),
    getManageableOrganizations(user.id),
    getDisabledTaxonomy(),
  ]);
  const orgs = manageable.map((m) => ({ id: m.organization.id, name: m.organization.organization_name }));
  if (space.organizations && !orgs.some((o) => o.id === space.organizations!.id)) {
    orgs.unshift({ id: space.organizations.id, name: space.organizations.organization_name });
  }
  // Only the personal owner may keep/move a listing as personal.
  const canListPersonally = space.owner_id === user.id && hasRole(user, "owner");

  return (
    <SpaceForm
      mode="edit"
      spaceId={space.id}
      defaults={spaceToForm(space, women, location)}
      organizations={orgs}
      disabled={disabled}
      canListPersonally={canListPersonally || space.organization_id === null}
    />
  );
}
