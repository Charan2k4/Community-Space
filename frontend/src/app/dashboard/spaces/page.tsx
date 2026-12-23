import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarClock, ImageIcon, Pencil, Plus, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { AccessDenied } from "@/components/common/access-denied";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { ListingStatusBadge } from "@/components/common/status-badges";
import { SpacePhoto } from "@/features/spaces/components/space-photo";
import { getManagedSpaces } from "@/features/spaces/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { CATEGORY_LABELS } from "@/lib/constants";
import { formatPrice, pluralize } from "@/lib/format";
import type { SpaceCategory } from "@/types/app";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.mySpaces };

export default async function MySpacesPage() {
  const user = await requireUser("/dashboard/spaces");
  if (!hasRole(user, "owner") && !hasRole(user, "organization_representative")) {
    return (
      <AccessDenied
        title="Listing spaces is for providers"
        description="Turn on space provider features from your profile to list a space."
        action={
          <Button asChild size="lg">
            <Link href="/dashboard/profile#roles">Go to profile</Link>
          </Button>
        }
      />
    );
  }
  const spaces = await getManagedSpaces(user.id);
  const visible = spaces.filter((s) => s.listing_status !== "archived");
  const archived = spaces.length - visible.length;

  return (
    <div className="space-y-6">
      <PageHeader
        title={PAGE_NAMES.mySpaces}
        description="Listings you own, and listings of organisations you help manage."
        actions={
          <Button asChild>
            <Link href={ROUTES.newSpace}>
              <Plus aria-hidden="true" /> {PAGE_NAMES.listSpace}
            </Link>
          </Button>
        }
      />
      {visible.length === 0 ? (
        <EmptyState
          icon={Warehouse}
          title="No spaces listed yet"
          description="Listing takes about five minutes. Start with the basics; you can add photos and availability right after."
          action={
            <Button asChild>
              <Link href="/dashboard/spaces/new">
                <Plus /> List your first space
              </Link>
            </Button>
          }
        />
      ) : (
        <ul className="grid gap-4 md:grid-cols-2">
          {visible.map((s) => (
            <li key={s.id} className="flex flex-col overflow-hidden rounded-lg border bg-card">
              <Link href={`/dashboard/spaces/${s.id}`} className="group block">
                <SpacePhoto path={s.cover_photo} alt="" sizes="(min-width: 768px) 40vw, 100vw" className="aspect-[16/9]" />
              </Link>
              <div className="flex flex-1 flex-col gap-3 p-4">
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <Link href={`/dashboard/spaces/${s.id}`} className="block truncate font-medium hover:underline">
                      {s.space_name}
                    </Link>
                    <p className="text-sm text-muted-foreground">
                      {CATEGORY_LABELS[s.category as SpaceCategory] ?? s.category} · {s.neighbourhood}, {s.city}
                    </p>
                  </div>
                  <ListingStatusBadge status={s.listing_status} />
                </div>
                <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground">
                  <span>{formatPrice(s.pricing_type, s.price_amount, s.pricing_unit, s.currency)}</span>
                  <span className="inline-flex items-center gap-1">
                    <ImageIcon className="size-3.5" /> {pluralize(s.photo_count, "photo")}
                  </span>
                  {s.organization && (
                    <span className="inline-flex items-center gap-1">
                      <Building2 className="size-3.5" /> {s.organization.organization_name}
                    </span>
                  )}
                </div>
                <div className="mt-auto flex flex-wrap gap-2 pt-1">
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboard/spaces/${s.id}/edit`}>
                      <Pencil /> Edit
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboard/spaces/${s.id}/photos`}>
                      <ImageIcon /> Photos
                    </Link>
                  </Button>
                  <Button asChild size="sm" variant="outline">
                    <Link href={`/dashboard/spaces/${s.id}/availability`}>
                      <CalendarClock /> Availability
                    </Link>
                  </Button>
                </div>
              </div>
            </li>
          ))}
        </ul>
      )}
      {archived > 0 && (
        <p className="text-sm text-muted-foreground">
          {pluralize(archived, "archived listing")} kept for booking history (not shown publicly).
        </p>
      )}
    </div>
  );
}
