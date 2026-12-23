import type { Metadata } from "next";
import { Info } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { PageHeader } from "@/components/common/page-header";
import { OrganizationForm } from "@/features/organizations/components/organization-form";
import { hasRole, requireUser } from "@/lib/auth";
import { ROLE_LABELS } from "@/lib/constants";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.registerOrganisation };

/**
 * Register an Organisation, for any signed-in account. No second account is
 * needed: the organisation representative role is added to this account when
 * the organisation is created (see createOrganization).
 */
export default async function NewOrganizationPage() {
  const user = await requireUser(ROUTES.newOrganisation);
  const isRepresentative = hasRole(user, "organization_representative");

  return (
    <div className="space-y-6">
      <PageHeader
        eyebrow={PAGE_NAMES.organisations}
        title={PAGE_NAMES.registerOrganisation}
        description="Create a profile for your NGO, school, college, housing society or community group. You'll be its owner and can invite your team afterwards."
      />
      {!isRepresentative && (
        <div className="flex items-start gap-3 rounded-lg border border-primary/20 bg-secondary px-4 py-3 text-sm text-secondary-foreground">
          <Info className="mt-0.5 size-4 shrink-0" aria-hidden="true" />
          <p>
            You&apos;re registering with your current account ({user.email}). When you create the organisation, the{" "}
            <strong className="font-semibold">{ROLE_LABELS.organization_representative}</strong> role is added to it. You keep
            everything you can do now.
          </p>
        </div>
      )}
      <Card>
        <CardContent>
          <OrganizationForm
            mode="create"
            defaults={{ organizationName: "", organizationType: "ngo", description: "", email: "", phone: "", location: "", website: "" }}
          />
        </CardContent>
      </Card>
    </div>
  );
}
