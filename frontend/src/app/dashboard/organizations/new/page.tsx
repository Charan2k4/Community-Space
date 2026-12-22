import type { Metadata } from "next";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { AccessDenied } from "@/components/common/access-denied";
import { PageHeader } from "@/components/common/page-header";
import { OrganizationForm } from "@/features/organizations/components/organization-form";
import { hasRole, requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "New organisation" };

export default async function NewOrganizationPage() {
  const user = await requireUser("/dashboard/organizations/new");
  if (!hasRole(user, "organization_representative")) {
    return (
      <AccessDenied
        title="Organisation representatives only"
        description="Turn on the organisation representative role in your profile to create an organisation."
        action={
          <Button asChild size="lg">
            <Link href="/dashboard/profile#roles">Go to profile</Link>
          </Button>
        }
      />
    );
  }
  return (
    <div className="space-y-6">
      <PageHeader title="New organisation" description="You'll be its owner and can invite your team afterwards." />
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
