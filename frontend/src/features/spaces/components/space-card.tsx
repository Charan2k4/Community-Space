import Link from "next/link";
import { Building2, MapPin, Users } from "lucide-react";
import { CATEGORY_LABELS, FACILITY_LABELS } from "@/lib/constants";
import { formatPrice } from "@/lib/format";
import type { PricingType, PricingUnit, SpaceCategory, SpaceFacility, WomenVerificationStatus } from "@/types/app";
import { FavoriteButton } from "@/features/favorites/components/favorite-button";
import { SpacePhoto } from "./space-photo";
import { WomenBadges } from "./women-badges";

export interface SpaceCardData {
  id: string;
  space_name: string;
  category: SpaceCategory;
  neighbourhood: string;
  city: string;
  capacity: number;
  pricing_type: PricingType;
  price_amount: number | null;
  pricing_unit: PricingUnit | null;
  currency: string;
  facilities: SpaceFacility[];
  women_friendly: boolean;
  women_only: boolean;
  women_led_provider: boolean;
  women_verification_status: WomenVerificationStatus;
  cover_photo_path: string | null;
  organization_name: string | null;
  is_low_cost?: boolean;
}

export function SpaceCard({
  space,
  favorited,
  signedIn,
  eager,
}: {
  space: SpaceCardData;
  favorited: boolean;
  signedIn: boolean;
  /** First cards on a page: load the photo immediately. */
  eager?: boolean;
}) {
  const facilities = space.facilities.slice(0, 3);
  const extra = space.facilities.length - facilities.length;
  const affordability =
    space.pricing_type === "free"
      ? "Free"
      : space.pricing_type === "discounted"
        ? "Community rate"
        : space.is_low_cost
          ? "Low-cost"
          : null;

  return (
    <article className="group relative flex flex-col overflow-hidden rounded-lg border bg-card transition-colors hover:border-foreground/30">
      <div className="relative">
        <SpacePhoto path={space.cover_photo_path} alt={space.space_name} className="aspect-[4/3]" eager={eager} />
        <div className="absolute top-3 right-3 z-10">
          <FavoriteButton spaceId={space.id} initialFavorited={favorited} signedIn={signedIn} />
        </div>
        {affordability && (
          <span className="absolute top-3 left-3 rounded-md bg-background/95 px-2 py-1 text-xs font-semibold text-primary">
            {affordability}
          </span>
        )}
      </div>
      <div className="flex flex-1 flex-col gap-3 p-4">
        <div className="space-y-1">
          <p className="text-xs font-medium tracking-wide text-muted-foreground uppercase">{CATEGORY_LABELS[space.category]}</p>
          <h3 className="line-clamp-1 text-base font-semibold">
            <Link href={`/spaces/${space.id}`} className="after:absolute after:inset-0 focus-visible:outline-none">
              {space.space_name}
            </Link>
          </h3>
          <p className="flex items-center gap-1 text-sm text-muted-foreground">
            <MapPin className="size-3.5 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {space.neighbourhood}, {space.city}
            </span>
          </p>
          {space.organization_name && (
            <p className="flex items-center gap-1 text-xs text-muted-foreground">
              <Building2 className="size-3.5 shrink-0" aria-hidden="true" />
              <span className="truncate">{space.organization_name}</span>
            </p>
          )}
        </div>

        <WomenBadges
          womenFriendly={space.women_friendly}
          womenOnly={space.women_only}
          womenLed={space.women_led_provider}
          verified={space.women_verification_status === "verified"}
          className="relative z-10"
        />

        {facilities.length > 0 && (
          <p className="text-xs text-muted-foreground">
            {facilities.map((f) => FACILITY_LABELS[f]).join(" · ")}
            {extra > 0 && ` · +${extra} more`}
          </p>
        )}

        <div className="mt-auto flex items-end justify-between gap-2 border-t pt-3">
          <span className="flex items-center gap-1 text-sm text-muted-foreground">
            <Users className="size-4" aria-hidden="true" /> Up to {space.capacity}
          </span>
          <span className="text-right text-sm font-semibold">
            {formatPrice(space.pricing_type, space.price_amount, space.pricing_unit, space.currency)}
          </span>
        </div>
        <span aria-hidden="true" className="text-sm font-medium text-primary group-hover:underline">
          View details →
        </span>
      </div>
    </article>
  );
}

export function SpaceCardGrid({ children }: { children: React.ReactNode }) {
  return <div className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{children}</div>;
}
