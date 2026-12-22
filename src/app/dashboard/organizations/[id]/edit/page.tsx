import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { Card, CardContent } from "@/components/ui/card";
import { AccessDenied } from "@/components/shared/access-denied";
import { PageHeader } from "@/components/shared/page-header";
import { OrganizationForm } from "@/features/organizations/components/organization-form";
import { getOrganizationForMember } from "@/features/organizations/queries";
import { requireUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Edit organisation" };

export default async function EditOrganizationPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/organizations/${id}/edit`);
  if (!isUuid(id)) notFound();
  const data = await getOrganizationForMember(id, user.id);
  if (!data) notFound();
  if (data.myRole !== "owner" && data.myRole !== "admin") {
    return <AccessDenied title="Only owners and admins can edit this organisation" />;
  }
  const o = data.organization;
  return (
    <div className="space-y-6">
      <PageHeader title={`Edit ${o.organization_name}`} />
      <Card>
        <CardContent>
          <OrganizationForm
            mode="edit"
            organizationId={o.id}
            defaults={{
              organizationName: o.organization_name,
              organizationType: o.organization_type,
              description: o.description ?? "",
              email: o.email ?? "",
              phone: o.phone ?? "",
              location: o.location ?? "",
              website: o.website ?? "",
            }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
