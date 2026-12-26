import type { Database } from "./database.types";

type PublicSchema = Database["public"];
export type Tables<T extends keyof PublicSchema["Tables"]> = PublicSchema["Tables"][T]["Row"];
export type Enums<T extends keyof PublicSchema["Enums"]> = PublicSchema["Enums"][T];
export type RpcReturn<T extends keyof PublicSchema["Functions"]> = PublicSchema["Functions"][T]["Returns"];

export type AppRole = Enums<"app_role">;
export type OrganizationType = Enums<"organization_type">;
export type MembershipRole = Enums<"membership_role">;
export type VerificationStatus = Enums<"verification_status">;
export type SpaceCategory = Enums<"space_category">;
export type SpacePurpose = Enums<"space_purpose">;
export type SpaceFacility = Enums<"space_facility">;
export type PricingType = Enums<"pricing_type">;
export type PricingUnit = Enums<"pricing_unit">;
export type ListingStatus = Enums<"listing_status">;
export type WomenVerificationStatus = Enums<"women_verification_status">;
export type PrivacyFeature = Enums<"privacy_feature">;
export type SecurityFeature = Enums<"security_feature">;
export type BookingStatus = Enums<"booking_status">;
export type NotificationType = Enums<"notification_type">;
export type VerificationClaim = Enums<"verification_claim">;
export type VerificationRequestStatus = Enums<"verification_request_status">;
export type VerificationAnswer = Enums<"verification_answer">;
export type ReportCategory = Enums<"report_category">;
export type ReportStatus = Enums<"report_status">;

export type Space = Tables<"spaces">;
export type SpacePhoto = Tables<"space_photos">;
export type SpaceWomenFeatures = Tables<"space_women_features">;
export type Organization = Tables<"organizations">;
export type OrganizationMember = Tables<"organization_members">;
export type Booking = Tables<"bookings">;
export type Profile = Tables<"profiles">;
export type AvailabilitySlot = Tables<"space_availability">;
export type UnavailablePeriod = Tables<"space_unavailable_periods">;

type RawSearchResult = PublicSchema["Functions"]["search_spaces"]["Returns"][number];
/** search_spaces row with correct nullability (generated RETURNS TABLE types are all non-null). */
export type SearchResult = Omit<
  RawSearchResult,
  "cover_photo_path" | "organization_id" | "organization_name" | "price_amount" | "pricing_unit"
> & {
  cover_photo_path: string | null;
  organization_id: string | null;
  organization_name: string | null;
  price_amount: number | null;
  pricing_unit: Enums<"pricing_unit"> | null;
};
export type ScheduleEntry = PublicSchema["Functions"]["get_space_schedule"]["Returns"][number];

export type PriceTier = "free" | "discounted" | "low_cost" | "paid";
