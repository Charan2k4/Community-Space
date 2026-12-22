import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { PhotoManager } from "@/features/spaces/components/photo-manager";
import { getManagedSpace } from "@/features/spaces/queries";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Photos" };

export default async function SpacePhotosPage({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const user = await requireUser(`/dashboard/spaces/${id}/photos`);
  const space = await getManagedSpace(id, user);
  if (!space) notFound();
  if (space.listing_status === "archived") {
    return <p className="text-sm text-muted-foreground">Archived listings can&apos;t be changed.</p>;
  }
  return (
    <div className="space-y-2">
      <p className="text-sm text-muted-foreground">
        The first photo is the cover shown in search. Bright, wide photos of the room, entrance and washrooms help groups decide.
      </p>
      <PhotoManager key={space.space_photos.map((p) => p.id).join()} spaceId={space.id} photos={space.space_photos} />
    </div>
  );
}
