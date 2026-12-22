import type {
  AppRole,
  BookingStatus,
  ListingStatus,
  MembershipRole,
  OrganizationType,
  PriceTier,
  PricingType,
  PricingUnit,
  PrivacyFeature,
  SecurityFeature,
  SpaceCategory,
  SpaceFacility,
  SpacePurpose,
  VerificationStatus,
  WomenVerificationStatus,
} from "@/types/app";

export const APP_NAME = "Community Space Bank";
export const APP_TAGLINE = "Unused spaces, opened up for community good.";

/** Turns a label map into typed [value, label] pairs for selects/checkboxes. */
export function options<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

export const ROLE_LABELS = {
  seeker: "Space seeker",
  owner: "Space owner / manager",
  organization_representative: "Organization representative",
  admin: "Administrator",
} satisfies Record<AppRole, string>;

export const ORGANIZATION_TYPE_LABELS = {
  ngo: "NGO",
  housing_society: "Housing society",
  college: "College",
  educational_institution: "Educational institution",
  community_organization: "Community organization",
  other: "Other institution",
} satisfies Record<OrganizationType, string>;

export const MEMBERSHIP_ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  manager: "Space manager",
  member: "Member",
} satisfies Record<MembershipRole, string>;

export const MEMBERSHIP_ROLE_DESCRIPTIONS = {
  owner: "Full control, including members and deleting the organization.",
  admin: "Edit the profile, manage members and all spaces.",
  manager: "Create and manage the organization's spaces and bookings.",
  member: "View the organization's spaces and bookings.",
} satisfies Record<MembershipRole, string>;

export const VERIFICATION_LABELS = {
  unverified: "Not verified",
  pending: "Verification pending",
  verified: "Verified",
  rejected: "Verification declined",
} satisfies Record<VerificationStatus, string>;

export const CATEGORY_LABELS = {
  community_hall: "Community hall",
  classroom: "Classroom",
  meeting_room: "Meeting room",
  auditorium: "Auditorium",
  workshop_space: "Workshop space",
  office_space: "Office / co-working",
  open_ground: "Open ground",
  terrace: "Terrace / rooftop",
  library: "Library / reading room",
  studio: "Studio",
  kitchen: "Community kitchen",
  other: "Other",
} satisfies Record<SpaceCategory, string>;

export const PURPOSE_LABELS = {
  workshop: "Workshops",
  meeting: "Meetings",
  training: "Training sessions",
  education: "Educational programmes",
  community_event: "Community events",
  cultural_event: "Cultural events",
  health_camp: "Health camps",
  sports_fitness: "Sports & fitness",
  coworking: "Co-working",
  exhibition: "Exhibitions",
  skill_development: "Skill development",
  financial_literacy: "Financial literacy",
  vocational_training: "Vocational training",
  entrepreneurship: "Entrepreneurship",
  self_help_group: "Self-help group meetings",
  networking: "Networking",
  awareness_programme: "Awareness programmes",
  other: "Other activities",
} satisfies Record<SpacePurpose, string>;

/** Activities highlighted for women-focused programmes. */
export const WOMEN_FOCUSED_PURPOSES: SpacePurpose[] = [
  "skill_development",
  "financial_literacy",
  "vocational_training",
  "entrepreneurship",
  "self_help_group",
  "networking",
  "awareness_programme",
];

export const FACILITY_LABELS = {
  wifi: "Wi-Fi",
  projector: "Projector",
  sound_system: "Sound system",
  microphone: "Microphone",
  whiteboard: "Whiteboard",
  chairs: "Chairs",
  tables: "Tables",
  air_conditioning: "Air conditioning",
  fans: "Fans",
  power_backup: "Power backup",
  drinking_water: "Drinking water",
  kitchen: "Kitchen access",
  parking: "Parking",
  wheelchair_access: "Wheelchair access",
  first_aid: "First-aid kit",
  stage: "Stage",
  storage: "Storage space",
} satisfies Record<SpaceFacility, string>;

export const PRICING_TYPE_LABELS = {
  free: "Free",
  discounted: "Discounted (community rate)",
  paid: "Paid",
} satisfies Record<PricingType, string>;

export const PRICING_UNIT_LABELS = {
  hour: "per hour",
  half_day: "per half-day",
  day: "per day",
  session: "per session",
  week: "per week",
  month: "per month",
} satisfies Record<PricingUnit, string>;

export const PRICE_TIER_LABELS = {
  free: "Free",
  discounted: "Discounted",
  low_cost: "Low-cost",
  paid: "Paid",
} satisfies Record<PriceTier, string>;

export const LISTING_STATUS_LABELS = {
  draft: "Draft",
  published: "Published",
  unpublished: "Unpublished",
  archived: "Archived",
} satisfies Record<ListingStatus, string>;

export const WOMEN_VERIFICATION_LABELS = {
  self_reported: "Self-reported by provider",
  pending: "Verification pending",
  verified: "Verified by platform",
  rejected: "Not verified",
} satisfies Record<WomenVerificationStatus, string>;

export const PRIVACY_FEATURE_LABELS = {
  private_room: "Private / closed room",
  separate_entrance: "Separate entrance",
  curtained_area: "Curtained or screened area",
  women_staff_on_site: "Women staff on site",
  restricted_entry: "Restricted entry during sessions",
  no_cctv_in_private_areas: "No cameras in private areas",
} satisfies Record<PrivacyFeature, string>;

export const SECURITY_FEATURE_LABELS = {
  cctv: "CCTV in common areas",
  security_guard: "Security guard",
  female_security_staff: "Female security staff",
  well_lit_access: "Well-lit access route",
  emergency_contacts_displayed: "Emergency contacts displayed",
  near_public_transport: "Near public transport",
  gated_premises: "Gated premises",
} satisfies Record<SecurityFeature, string>;

export const BOOKING_STATUS_LABELS = {
  pending: "Pending",
  accepted: "Accepted",
  rejected: "Rejected",
  cancelled: "Cancelled",
} satisfies Record<BookingStatus, string>;

export const TIMEZONE_OPTIONS = [
  { value: "Asia/Kolkata", label: "India (IST, UTC+05:30)" },
  { value: "Asia/Kathmandu", label: "Nepal (UTC+05:45)" },
  { value: "Asia/Dhaka", label: "Bangladesh (UTC+06:00)" },
  { value: "Asia/Colombo", label: "Sri Lanka (UTC+05:30)" },
  { value: "Asia/Dubai", label: "Gulf (UTC+04:00)" },
  { value: "Europe/London", label: "United Kingdom" },
  { value: "UTC", label: "UTC" },
] as const;

export const DEFAULT_TIMEZONE = "Asia/Kolkata";
export const EXPLORE_PAGE_SIZE = 12;
