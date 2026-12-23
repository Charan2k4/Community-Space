"use client";

import Image from "next/image";
import { useState } from "react";
import { cn } from "@/lib/utils";
import { spacePhotoUrl } from "@/lib/supabase/storage";
import { SpacePhoto } from "./space-photo";

export function PhotoGallery({ photos, name }: { photos: { id: string; storage_path: string }[]; name: string }) {
  const [active, setActive] = useState(0);
  if (photos.length === 0) {
    // No photos yet: a short placeholder rather than a full-height empty gallery.
    return <SpacePhoto path={null} alt={name} className="aspect-[3/1] rounded-lg sm:aspect-[4/1]" />;
  }
  const current = photos[Math.min(active, photos.length - 1)];

  return (
    <div className="space-y-3">
      <div className="relative aspect-[16/9] overflow-hidden rounded-lg bg-muted">
        <Image
          src={spacePhotoUrl(current.storage_path)!}
          alt={`${name}: photo ${active + 1} of ${photos.length}`}
          fill
          preload
          fetchPriority="high"
          sizes="(min-width: 1024px) 66vw, 100vw"
          className="object-cover"
        />
      </div>
      {photos.length > 1 && (
        <div className="flex gap-2 overflow-x-auto pb-1" role="list" aria-label="Photos">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              role="listitem"
              onClick={() => setActive(i)}
              aria-label={`Show photo ${i + 1}`}
              aria-current={i === active}
              className={cn(
                "relative h-16 w-24 shrink-0 overflow-hidden rounded-lg ring-2 ring-transparent transition",
                i === active ? "ring-primary" : "opacity-75 hover:opacity-100",
              )}
            >
              <Image src={spacePhotoUrl(p.storage_path)!} alt="" fill sizes="96px" className="object-cover" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
