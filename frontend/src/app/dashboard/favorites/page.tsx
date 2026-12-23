import type { Metadata } from "next";
import Link from "next/link";
import { Heart } from "lucide-react";
import { Button } from "@/components/ui/button";
import { EmptyState } from "@/components/common/empty-state";
import { PageHeader } from "@/components/common/page-header";
import { SpaceCard, SpaceCardGrid, type SpaceCardData } from "@/features/spaces/components/space-card";
import { getFavoriteSpaces } from "@/features/favorites/queries";
import { requireUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.favourites };

export default async function FavoritesPage() {
  const user = await requireUser("/dashboard/favorites");
  const favorites = await getFavoriteSpaces(user.id);

  const cards: SpaceCardData[] = favorites.flatMap(({ spaces: s }) => {
    if (!s) return [];
    const women = Array.isArray(s.space_women_features) ? s.space_women_features[0] : s.space_women_features;
    const cover = [...(s.space_photos ?? [])].sort((a, b) => a.display_order - b.display_order)[0]?.storage_path ?? null;
    return [
      {
        id: s.id,
        space_name: s.space_name,
        category: s.category,
        neighbourhood: s.neighbourhood,
        city: s.city,
        capacity: s.capacity,
        pricing_type: s.pricing_type,
        price_amount: s.price_amount,
        pricing_unit: s.pricing_unit,
        currency: s.currency,
        facilities: s.facilities,
        women_friendly: women?.women_friendly ?? false,
        women_only: women?.women_only ?? false,
        women_led_provider: women?.women_led_provider ?? false,
        women_verification_status: women?.verification_status ?? "self_reported",
        cover_photo_path: cover,
        organization_name: s.organizations?.organization_name ?? null,
      },
    ];
  });

  return (
    <div className="space-y-6">
      <PageHeader title="Favourites" description="Spaces you've saved for later." />
      {cards.length === 0 ? (
        <EmptyState
          icon={Heart}
          title="No saved spaces yet"
          description="Tap the heart on any space to save it here."
          action={
            <Button asChild>
              <Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link>
            </Button>
          }
        />
      ) : (
        <SpaceCardGrid>
          {cards.map((c) => (
            <SpaceCard key={c.id} space={c} favorited signedIn />
          ))}
        </SpaceCardGrid>
      )}
    </div>
  );
}
