import Image from "next/image";
import Link from "next/link";
import { ArrowRight, ArrowUpRight } from "lucide-react";
import { PHOTOS, type PhotoId } from "@/assets/photos";
import { SPACE_TYPE_PRESETS, presetHref } from "@/features/discovery/presets";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import type { SpaceTypeCollectionId } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";

/**
 * Photo, grid placement and type size for each space-type collection. Sizes
 * vary on purpose (an editorial grid, not a row of identical cards). The grid
 * uses dense packing so there are no gaps at any breakpoint.
 */
type TileSize = "large" | "wide" | "tall" | "small";

const TILES: Record<SpaceTypeCollectionId, { photo: PhotoId; size: TileSize; className: string }> = {
  "community-halls": { photo: "communityHallSession", size: "large", className: "col-span-2 lg:row-span-2" },
  classrooms: { photo: "classroom", size: "tall", className: "row-span-2" },
  "meeting-rooms": { photo: "meetingRoom", size: "small", className: "" },
  auditoriums: { photo: "auditorium", size: "small", className: "" },
  workshops: { photo: "weavingWorkshop", size: "small", className: "" },
  coworking: { photo: "coworking", size: "wide", className: "col-span-2" },
  "training-centres": { photo: "trainingCentre", size: "small", className: "" },
  "other-spaces": { photo: "communityKitchen", size: "wide", className: "col-span-2 lg:col-span-4" },
};

const SIZES: Record<TileSize, string> = {
  large: "(min-width: 1024px) 50vw, 100vw",
  wide: "(min-width: 1024px) 50vw, 100vw",
  tall: "(min-width: 1024px) 25vw, 50vw",
  small: "(min-width: 1024px) 25vw, 50vw",
};

export function SpaceTypeGrid() {
  return (
    <section aria-labelledby="types-heading" className="container-page py-16 md:py-24">
      <div className="mb-8 flex flex-col gap-4 md:mb-10 md:flex-row md:items-end md:justify-between">
        <div className="max-w-2xl space-y-3">
          <p className="eyebrow text-primary">Browse by space type</p>
          <h2 id="types-heading" className="text-section text-balance">
            The right room for every gathering
          </h2>
        </div>
        <Link href={ROUTES.explore} className="inline-flex items-center gap-1.5 text-sm font-medium text-primary underline-offset-4 hover:underline">
          {PAGE_NAMES.explore} <ArrowRight className="size-4" aria-hidden="true" />
        </Link>
      </div>

      <ul className="grid grid-flow-row-dense auto-rows-[11rem] grid-cols-2 gap-3 sm:auto-rows-[13rem] lg:auto-rows-[14rem] lg:grid-cols-4 lg:gap-4">
        {SPACE_TYPE_PRESETS.map((preset) => {
          const tile = TILES[preset.id as SpaceTypeCollectionId];
          const photo = PHOTOS[tile.photo];
          return (
            <li key={preset.id} className={tile.className}>
              <Link
                href={presetHref(preset)}
                className="group relative flex h-full overflow-hidden rounded-lg bg-forest text-forest-foreground focus-visible:ring-3 focus-visible:ring-ring focus-visible:ring-offset-2 focus-visible:ring-offset-background focus-visible:outline-none"
              >
                <Image
                  src={photo.src}
                  alt=""
                  fill
                  placeholder="blur"
                  sizes={SIZES[tile.size]}
                  className="object-cover transition-transform duration-500 group-hover:scale-[1.03] motion-reduce:transition-none"
                />
                <span aria-hidden="true" className="absolute inset-0 bg-gradient-to-t from-forest/90 via-forest/40 to-forest/0" />
                <span className="relative mt-auto flex w-full items-end justify-between gap-3 p-4 sm:p-5">
                  <span className="min-w-0">
                    <span className={cn("block font-heading leading-tight", tile.size === "large" ? "text-3xl sm:text-4xl" : "text-xl sm:text-2xl")}>
                      {preset.title}
                    </span>
                    {/* Small tiles are too narrow on phones for a description; the title is enough there. */}
                    <span className={cn("mt-1 line-clamp-2 text-sm text-forest-foreground/85", tile.size === "small" && "max-sm:hidden")}>
                      {preset.description}
                    </span>
                  </span>
                  <ArrowUpRight
                    className="size-5 shrink-0 opacity-70 transition-opacity group-hover:opacity-100"
                    aria-hidden="true"
                  />
                </span>
              </Link>
            </li>
          );
        })}
      </ul>
    </section>
  );
}
