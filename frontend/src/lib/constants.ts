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
  ReportCategory,
  ReportStatus,
  SecurityFeature,
  SpaceFacility,
  VerificationAnswer,
  VerificationClaim,
  VerificationRequestStatus,
  VerificationStatus,
} from "@/types/app";

export const APP_NAME = "Community Space Bank";
export const APP_TAGLINE = "Unused spaces, opened up for community good.";

/** Turns a label map into typed [value, label] pairs for selects/checkboxes. */
export function options<T extends string>(labels: Record<T, string>): { value: T; label: string }[] {
  return (Object.keys(labels) as T[]).map((value) => ({ value, label: labels[value] }));
}

// Activity and space-type names live in the shared taxonomy.
export { CATEGORY_LABELS, PURPOSE_LABELS, WOMEN_FOCUSED_PURPOSES } from "./taxonomy";

export const ROLE_LABELS = {
  seeker: "Space Seeker",
  owner: "Space Owner",
  organization_representative: "Organisation Representative",
  admin: "Administrator",
} satisfies Record<AppRole, string>;

/** What each role lets an account do (profile page, dashboard and account menu). */
export const ROLE_DESCRIPTIONS = {
  seeker: "Search spaces, save favourites and send booking requests.",
  owner: "List spaces you own or manage, set availability and accept or decline requests.",
  organization_representative: "Register organisations, list spaces under their name and invite team members.",
  admin: "Platform administration. Granted by the platform team only.",
} satisfies Record<AppRole, string>;

export const ORGANIZATION_TYPE_LABELS = {
  ngo: "NGO",
  housing_society: "Housing society",
  college: "College",
  educational_institution: "Educational institution",
  community_organization: "Community organisation",
  other: "Other institution",
} satisfies Record<OrganizationType, string>;

export const MEMBERSHIP_ROLE_LABELS = {
  owner: "Owner",
  admin: "Admin",
  manager: "Space manager",
  member: "Member",
} satisfies Record<MembershipRole, string>;

export const MEMBERSHIP_ROLE_DESCRIPTIONS = {
  owner: "Full control, including members and deleting the organisation.",
  admin: "Edit the profile, manage members and all spaces.",
  manager: "Create and manage the organisation's spaces and bookings.",
  member: "View the organisation's spaces and bookings.",
} satisfies Record<MembershipRole, string>;

export const VERIFICATION_LABELS = {
  unverified: "Not verified",
  pending: "Verification pending",
  verified: "Verified",
  rejected: "Verification declined",
} satisfies Record<VerificationStatus, string>;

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
  discounted: "Discounted community rate",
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
  pending_approval: "Pending approval",
  changes_requested: "Changes requested",
  rejected: "Not approved",
  // "published" in the database: approved by the platform and visible to everyone.
  published: "Approved",
  unpublished: "Unpublished",
  archived: "Archived",
} satisfies Record<ListingStatus, string>;

/** Administrator audit log. An action missing here is shown by its stored name. */
export const AUDIT_ACTION_LABELS: Record<string, string> = {
  "listing.approved": "Approved a listing",
  "listing.changes_requested": "Asked for changes to a listing",
  "listing.rejected": "Rejected a listing",
  "verification.review_started": "Started a verification review",
  "verification.verified": "Verified a space",
  "verification.changes_requested": "Asked for more verification details",
  "verification.rejected": "Rejected a verification",
  "verification.revoked": "Removed a verification",
  "report.under_review": "Took up a report",
  "report.updated": "Updated a report",
  "report.resolved": "Resolved a report",
  "report.dismissed": "Dismissed a report",
  "report.note_added": "Added an internal note",
  "report.provider_messaged": "Messaged a provider about a report",
  "organization.verified": "Verified an organisation",
  "organization.rejected": "Declined an organisation's verification",
  "organization.unverified": "Removed an organisation's verification",
  "account.restricted": "Restricted an account",
  "account.restored": "Restored an account",
  "settings.modified": "Changed platform settings",
  "checklist.added": "Added a checklist item",
  "checklist.modified": "Changed a checklist item",
};

/** Entries of a listing's review history. */
export const REVIEW_ACTION_LABELS: Record<string, string> = {
  submitted: "Submitted for approval",
  approved: "Approved",
  changes_requested: "Changes requested",
  rejected: "Not approved",
};

export const VERIFICATION_CLAIM_LABELS = {
  women_friendly: "Women-friendly",
  women_only: "Women-only",
} satisfies Record<VerificationClaim, string>;

export const VERIFICATION_REQUEST_LABELS = {
  draft: "Not submitted",
  pending: "Pending review",
  under_review: "Under review",
  changes_requested: "Changes requested",
  verified: "Verified",
  rejected: "Rejected",
  withdrawn: "Withdrawn",
} satisfies Record<VerificationRequestStatus, string>;

export const VERIFICATION_ANSWER_LABELS = {
  yes: "Yes",
  partly: "Partly",
  no: "No",
  not_applicable: "Not applicable",
} satisfies Record<VerificationAnswer, string>;

export const REPORT_CATEGORY_LABELS = {
  misleading_listing: "Misleading listing",
  incorrect_facilities: "Incorrect facilities",
  inappropriate_content: "Inappropriate content",
  suspected_fraud: "Suspected fraud",
  safety_concern: "Safety concern",
  booking_problem: "Problem with a booking",
  other: "Something else",
} satisfies Record<ReportCategory, string>;

export const REPORT_STATUS_LABELS = {
  submitted: "Submitted",
  under_review: "Under review",
  resolved: "Resolved",
  dismissed: "Dismissed",
} satisfies Record<ReportStatus, string>;

export const PRIVACY_FEATURE_LABELS = {
  private_room: "Private or closed room",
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
