import Link from "next/link";
import { notFound } from "next/navigation";
import { ArrowLeft, ExternalLink } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ListingStatusBadge } from "@/components/common/status-badges";
import { SpaceSubNav } from "@/features/spaces/components/space-sub-nav";
import { getManagedSpace } from "@/features/spaces/queries";
import { requireUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

export default async function ManageSpaceLayout({ children, params }: { children: React.ReactNode; params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}`);
  if (!isUuid(id)) notFound();
  const space = await getManagedSpace(id, user);
  if (!space) notFound();

  return (
    <div className="space-y-6">
      <div className="space-y-3">
        <Link href={ROUTES.mySpaces} className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground">
          <ArrowLeft className="size-4" /> {PAGE_NAMES.mySpaces}
        </Link>
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0 space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <h1 className="truncate text-2xl sm:text-3xl">{space.space_name}</h1>
              <ListingStatusBadge status={space.listing_status} />
            </div>
            <p className="text-sm text-muted-foreground">
              {space.neighbourhood}, {space.city}
              {space.organizations ? ` · ${space.organizations.organization_name}` : ""}
            </p>
          </div>
          {space.listing_status !== "archived" && (
            <Button asChild variant="outline" size="sm">
              <Link href={`/spaces/${space.id}`}>
                <ExternalLink /> {space.listing_status === "published" ? "View public page" : "Preview"}
              </Link>
            </Button>
          )}
        </div>
      </div>
      <SpaceSubNav spaceId={space.id} />
      {children}
    </div>
  );
}
