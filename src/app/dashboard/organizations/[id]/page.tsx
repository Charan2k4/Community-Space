import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink, Pencil, Plus, Trash2, Warehouse } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { EmptyState } from "@/components/shared/empty-state";
import { ListingStatusBadge, OrgVerificationBadge } from "@/components/shared/status-badges";
import { DeleteOrganizationButton } from "@/features/organizations/components/delete-organization-button";
import { MembersManager } from "@/features/organizations/components/members-manager";
import { getOrganizationForMember, MANAGER_ROLES } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { MEMBERSHIP_ROLE_LABELS, ORGANIZATION_TYPE_LABELS } from "@/lib/constants";
import { isUuid } from "@/schemas/common";

export const metadata: Metadata = { title: "Organisation" };

export default async function OrganizationDetailPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/organizations/${id}`);
  if (!isUuid(id)) notFound();
  const data = await getOrganizationForMember(id, user.id);
  if (!data) notFound();
  const { organization: org, myRole, members, spaces } = data;
  const isAdmin = myRole === "owner" || myRole === "admin";
  const isManager = MANAGER_ROLES.includes(myRole);
  const hasPublished = spaces.some((s) => s.listing_status === "published");

  return (
    <div className="space-y-6">
      <Link href="/dashboard/organizations" className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" /> Organisations
      </Link>
      <div className="flex flex-col gap-4 sm:flex-row sm:items-start sm:justify-between">
        <div className="space-y-2">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{ORGANIZATION_TYPE_LABELS[org.organization_type]}</Badge>
            <OrgVerificationBadge status={org.verification_status} />
            <span className="text-sm text-muted-foreground">Your role: {MEMBERSHIP_ROLE_LABELS[myRole]}</span>
          </div>
          <h1 className="text-2xl font-semibold sm:text-3xl">{org.organization_name}</h1>
          {org.description && <p className="max-w-2xl whitespace-pre-line text-muted-foreground">{org.description}</p>}
        </div>
        <div className="flex shrink-0 flex-wrap gap-2">
          {hasPublished && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/organizations/${org.id}`}>
                <ExternalLink /> Public page
              </Link>
            </Button>
          )}
          {isAdmin && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/dashboard/organizations/${org.id}/edit`}>
                <Pencil /> Edit
              </Link>
            </Button>
          )}
        </div>
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between">
          <div>
            <CardTitle className="font-sans text-base">Spaces</CardTitle>
            <CardDescription>Listings managed under this organisation.</CardDescription>
          </div>
          {isManager && hasRole(user, "organization_representative") && (
            <Button asChild size="sm">
              <Link href={`/dashboard/spaces/new?organization=${org.id}`}>
                <Plus /> Add space
              </Link>
            </Button>
          )}
        </CardHeader>
        <CardContent>
          {spaces.length === 0 ? (
            <EmptyState icon={Warehouse} title="No spaces yet" description="Spaces listed under this organisation will appear here." className="py-8" />
          ) : (
            <ul className="divide-y rounded-xl border">
              {spaces.map((s) => (
                <li key={s.id} className="flex flex-wrap items-center gap-3 p-3">
                  <div className="min-w-0 flex-1">
                    {isManager ? (
                      <Link href={`/dashboard/spaces/${s.id}`} className="font-medium hover:underline">{s.space_name}</Link>
                    ) : s.listing_status === "published" ? (
                      <Link href={`/spaces/${s.id}`} className="font-medium hover:underline">{s.space_name}</Link>
                    ) : (
                      <span className="font-medium">{s.space_name}</span>
                    )}
                    <p className="text-sm text-muted-foreground">
                      {s.neighbourhood}, {s.city} · up to {s.capacity}
                    </p>
                  </div>
                  <ListingStatusBadge status={s.listing_status} />
                </li>
              ))}
            </ul>
          )}
        </CardContent>
      </Card>

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-base">Members</CardTitle>
          <CardDescription>
            Owners and admins manage members. Owners, admins and space managers can manage the organisation&apos;s spaces and booking requests.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <MembersManager organizationId={org.id} members={members} myRole={myRole} myUserId={user.id} />
        </CardContent>
      </Card>

      {myRole === "owner" && (
        <Card className="border-destructive/30">
          <CardHeader>
            <CardTitle className="flex items-center gap-2 font-sans text-base">
              <Trash2 className="size-4.5" /> Delete organisation
            </CardTitle>
            <CardDescription>Only possible once it has no spaces. This can&apos;t be undone.</CardDescription>
          </CardHeader>
          <CardContent>
            <DeleteOrganizationButton organizationId={org.id} disabled={spaces.length > 0} />
          </CardContent>
        </Card>
      )}
    </div>
  );
}
