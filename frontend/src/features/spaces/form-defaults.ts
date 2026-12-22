import { DEFAULT_TIMEZONE } from "@/lib/constants";
import type { SpaceWomenFeatures } from "@/types/app";
import type { SpaceFormInput } from "./schemas";

/** The listing fields the form needs (location comes separately; it is not selectable directly). */
interface SpaceForForm {
  space_name: string;
  category: SpaceFormInput["details"]["category"];
  description: string;
  neighbourhood: string;
  city: string;
  state: string;
  capacity: number;
  suitable_purposes: SpaceFormInput["details"]["suitablePurposes"];
  facilities: SpaceFormInput["details"]["facilities"];
  resources: string[];
  pricing_type: SpaceFormInput["details"]["pricingType"];
  price_amount: number | null;
  pricing_unit: SpaceFormInput["details"]["pricingUnit"];
  usage_rules: string | null;
  timezone: string;
  organization_id: string | null;
  listing_status: string;
}
interface LocationForForm {
  address: string;
  postal_code: string;
  latitude: number | null;
  longitude: number | null;
}

export function emptySpaceForm(organizationId: string | null = null): SpaceFormInput {
  return {
    details: {
      spaceName: "",
      category: "community_hall",
      description: "",
      address: "",
      neighbourhood: "",
      city: "",
      state: "",
      postalCode: "",
      latitude: null,
      longitude: null,
      capacity: 20,
      suitablePurposes: [],
      facilities: [],
      resources: [],
      pricingType: "free",
      priceAmount: null,
      pricingUnit: null,
      usageRules: "",
      timezone: DEFAULT_TIMEZONE,
      organizationId,
    },
    women: {
      womenFriendly: false,
      womenOnly: false,
      womenLedProvider: false,
      washroomAvailable: false,
      childcareAvailable: false,
      menstrualHygieneAvailable: false,
      privacyFeatures: [],
      securityFeatures: [],
    },
    publish: false,
  };
}

export function spaceToForm(space: SpaceForForm, women: SpaceWomenFeatures | null, location: LocationForForm | null): SpaceFormInput {
  const base = emptySpaceForm();
  return {
    details: {
      spaceName: space.space_name,
      category: space.category,
      description: space.description,
      address: location?.address ?? "",
      neighbourhood: space.neighbourhood,
      city: space.city,
      state: space.state,
      postalCode: location?.postal_code ?? "",
      latitude: location?.latitude ?? null,
      longitude: location?.longitude ?? null,
      capacity: space.capacity,
      suitablePurposes: space.suitable_purposes,
      facilities: space.facilities,
      resources: space.resources,
      pricingType: space.pricing_type,
      priceAmount: space.price_amount === null ? null : Number(space.price_amount),
      pricingUnit: space.pricing_unit,
      usageRules: space.usage_rules ?? "",
      timezone: space.timezone,
      organizationId: space.organization_id,
    },
    women: women
      ? {
          womenFriendly: women.women_friendly,
          womenOnly: women.women_only,
          womenLedProvider: women.women_led_provider,
          washroomAvailable: women.washroom_available,
          childcareAvailable: women.childcare_available,
          menstrualHygieneAvailable: women.menstrual_hygiene_available,
          privacyFeatures: women.privacy_features,
          securityFeatures: women.security_features,
        }
      : base.women,
    publish: space.listing_status === "published",
  };
}
