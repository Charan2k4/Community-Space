import { apiData, apiError } from "@/features/api/v1";
import { getPublicSpace } from "@/features/spaces/queries";
import { isPlatformVerified } from "@/features/verification/status";
import { spacePhotoUrl } from "@/lib/supabase/storage";
import { isUuid } from "@/schemas/common";
import type { SpaceWomenFeatures } from "@/types/app";

/** GET /api/v1/spaces/{id}: one listing. The exact address is never included. */
export async function GET(_request: Request, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const space = isUuid(id) ? await getPublicSpace(id) : null;
  if (!space) return apiError(404, "not_found", "This space does not exist or is not public.");
  const women = (Array.isArray(space.women) ? space.women[0] : space.women) as SpaceWomenFeatures | null;
  return apiData({
    id: space.id,
    name: space.space_name,
    category: space.category,
    description: space.description,
    neighbourhood: space.neighbourhood,
    city: space.city,
    state: space.state,
    timezone: space.timezone,
    capacity: space.capacity,
    pricing: { type: space.pricing_type, amount: space.price_amount, unit: space.pricing_unit, currency: space.currency },
    facilities: space.facilities,
    resources: space.resources,
    activities: space.suitable_purposes,
    usageRules: space.usage_rules,
    status: space.listing_status,
    photos: space.space_photos.map((p) => spacePhotoUrl(p.storage_path)),
    women: women && {
      friendly: women.women_friendly,
      only: women.women_only,
      ledProvider: women.women_led_provider,
      platformVerified: isPlatformVerified(women),
      washroom: women.washroom_available,
      childcare: women.childcare_available,
      menstrualHygiene: women.menstrual_hygiene_available,
      privacyFeatures: women.privacy_features,
      securityFeatures: women.security_features,
    },
    organization: space.organizations && {
      id: space.organizations.id,
      name: space.organizations.organization_name,
      type: space.organizations.organization_type,
      verified: space.organizations.verification_status === "verified",
    },
    host: space.host && { name: space.host.full_name, memberSince: space.host.member_since },
  });
}
