import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Building2, Globe, Home, Mail, MapPin, Phone } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { OrgVerificationBadge } from "@/components/common/status-badges";
import { SpaceCard, SpaceCardGrid } from "@/features/spaces/components/space-card";
import { getOrganizationSpaces } from "@/features/discovery/queries";
import { getFavoriteIds } from "@/features/favorites/queries";
import { getPublicOrganization } from "@/features/organizations/queries";
import { getSessionUser } from "@/lib/auth";
import { isUuid } from "@/schemas/common";
import { ORGANIZATION_TYPE_LABELS } from "@/lib/constants";
import { pluralize } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

type Params = { params: Promise<{ id: string }> };

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { id } = await params;
  const org = isUuid(id) ? await getPublicOrganization(id) : null;
  return org
    ? { title: org.organization_name, description: org.description?.slice(0, 160) ?? undefined }
    : { title: "Organisation not found" };
}

export default async function OrganizationPage({ params }: Params) {
  const { id } = await params;
  if (!isUuid(id)) notFound();
  // RLS: visible to everyone only once it has a published space (plus its members and admins).
  const [org, user] = await Promise.all([getPublicOrganization(id), getSessionUser()]);
  if (!org) notFound();
  const [spaces, favoriteIds] = await Promise.all([getOrganizationSpaces(org.id), getFavoriteIds(user?.id)]);

  const website = org.website && /^https?:\/\//i.test(org.website) ? org.website : org.website ? `https://${org.website}` : null;

  return (
    <div className="container-page py-8 md:py-12">
      <div className="flex flex-col gap-6 rounded-lg border bg-card p-6 sm:flex-row sm:items-start sm:p-8">
        <div className="grid size-16 shrink-0 place-items-center rounded-lg bg-accent text-accent-foreground">
          <Building2 className="size-8" aria-hidden="true" />
        </div>
        <div className="min-w-0 flex-1 space-y-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="secondary">{ORGANIZATION_TYPE_LABELS[org.organization_type]}</Badge>
            <OrgVerificationBadge status={org.verification_status} />
          </div>
          <h1 className="text-3xl sm:text-4xl">{org.organization_name}</h1>
          {org.description && <p className="max-w-3xl whitespace-pre-line text-muted-foreground">{org.description}</p>}
          <ul className="flex flex-wrap gap-x-5 gap-y-2 text-sm">
            {org.location && (
              <li className="inline-flex items-center gap-1.5">
                <MapPin className="size-4 text-muted-foreground" aria-hidden="true" /> {org.location}
              </li>
            )}
            {org.email && (
              <li>
                <a href={`mailto:${org.email}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <Mail className="size-4 text-muted-foreground" aria-hidden="true" /> {org.email}
                </a>
              </li>
            )}
            {org.phone && (
              <li>
                <a href={`tel:${org.phone.replace(/\s/g, "")}`} className="inline-flex items-center gap-1.5 hover:underline">
                  <Phone className="size-4 text-muted-foreground" aria-hidden="true" /> {org.phone}
                </a>
              </li>
            )}
            {website && (
              <li>
                <a href={website} target="_blank" rel="noopener noreferrer nofollow" className="inline-flex items-center gap-1.5 hover:underline">
                  <Globe className="size-4 text-muted-foreground" aria-hidden="true" /> {org.website}
                </a>
              </li>
            )}
          </ul>
        </div>
      </div>

      <section className="mt-10" aria-labelledby="org-spaces">
        <h2 id="org-spaces" className="mb-1 text-2xl">Spaces</h2>
        <p className="mb-5 text-sm text-muted-foreground">
          {spaces.length ? `${pluralize(spaces.length, "published space")} listed by this organisation.` : null}
        </p>
        {spaces.length === 0 ? (
          <EmptyState
            icon={Home}
            title="No published spaces yet"
            description="This organisation hasn't published any spaces at the moment."
            action={
              <Button asChild variant="outline">
                <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
              </Button>
            }
          />
        ) : (
          <SpaceCardGrid>
            {spaces.map((s) => (
              <SpaceCard key={s.id} space={s} favorited={favoriteIds.has(s.id)} signedIn={Boolean(user)} />
            ))}
          </SpaceCardGrid>
        )}
      </section>
    </div>
  );
}
