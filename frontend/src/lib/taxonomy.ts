import type { SpaceCategory, SpacePurpose } from "@/types/app";

/**
 * The single activity and space-type taxonomy for the whole platform.
 *
 * Used by the List a Space form, the Explore Spaces filters, the space page,
 * the booking request form, the homepage categories and the curated
 * collections. Stored values are the `space_purpose` / `space_category`
 * database enums; this file only groups and names them. A unit test checks
 * that every enum value belongs to exactly one group.
 */

// ---------------------------------------------------------------------------
// Activities (spaces.suitable_purposes)
// ---------------------------------------------------------------------------

export const PURPOSE_LABELS = {
  // General community activities
  meeting: "Community meetings",
  workshop: "Educational workshops",
  training: "Training programmes",
  education: "Classes and tutoring",
  cultural_event: "Cultural activities",
  community_event: "Community events",
  networking: "Networking events",
  sports_fitness: "Sports and fitness",
  coworking: "Co-working",
  exhibition: "Exhibitions",
  other: "Other activities",
  // Women-focused activities
  skill_development: "Skill development",
  financial_literacy: "Financial literacy",
  vocational_training: "Vocational training",
  entrepreneurship: "Entrepreneurship workshops",
  self_help_group: "Self-help group meetings",
  womens_networking: "Women's networking",
  awareness_programme: "Awareness programmes",
  // NGO and community programmes
  ngo_workshop: "NGO workshops",
  community_outreach: "Community outreach",
  social_awareness: "Social awareness programmes",
  incubation_mentoring: "Incubator and mentoring activities",
  health_camp: "Health camps",
} satisfies Record<SpacePurpose, string>;

export type ActivityGroupId = "general" | "women" | "ngo";

export interface ActivityGroup {
  id: ActivityGroupId;
  title: string;
  description: string;
  /** "women" groups use the women-focused palette everywhere they appear. */
  tone: "default" | "women";
  purposes: readonly SpacePurpose[];
}

export const ACTIVITY_GROUPS = [
  {
    id: "general",
    title: "General community activities",
    description: "Everyday meetings, learning and events for any community group.",
    tone: "default",
    purposes: [
      "meeting",
      "workshop",
      "training",
      "education",
      "cultural_event",
      "community_event",
      "networking",
      "sports_fitness",
      "coworking",
      "exhibition",
      "other",
    ],
  },
  {
    id: "women",
    title: "Women-focused activities",
    description:
      "Programmes for women. Listings with these activities appear in women-focused discovery, including Spaces for NGOs Working with Women.",
    tone: "women",
    purposes: [
      "skill_development",
      "financial_literacy",
      "vocational_training",
      "entrepreneurship",
      "self_help_group",
      "womens_networking",
      "awareness_programme",
    ],
  },
  {
    id: "ngo",
    title: "NGO and community programmes",
    description: "Programmes run by NGOs, incubators and community organisations.",
    tone: "default",
    purposes: ["ngo_workshop", "community_outreach", "social_awareness", "incubation_mentoring", "health_camp"],
  },
] as const satisfies readonly ActivityGroup[];

type GroupedPurpose = (typeof ACTIVITY_GROUPS)[number]["purposes"][number];
// Compile-time guard: adding a database value without placing it in a group fails the type check.
const everyPurposeIsGrouped: [Exclude<SpacePurpose, GroupedPurpose>] extends [never] ? true : never = true;
void everyPurposeIsGrouped;

/** Women-focused activities (used by the "Spaces for NGOs Working with Women" collection). */
export const WOMEN_FOCUSED_PURPOSES: SpacePurpose[] = [...ACTIVITY_GROUPS[1].purposes];

export function activityGroupOf(purpose: SpacePurpose): ActivityGroup {
  return ACTIVITY_GROUPS.find((g) => (g.purposes as readonly SpacePurpose[]).includes(purpose)) ?? ACTIVITY_GROUPS[0];
}

/** Splits a list of activities by group, keeping the taxonomy order. Empty groups are dropped. */
export function groupPurposes(purposes: readonly SpacePurpose[]): { group: ActivityGroup; purposes: SpacePurpose[] }[] {
  return ACTIVITY_GROUPS.map((group) => ({
    group: group as ActivityGroup,
    purposes: (group.purposes as readonly SpacePurpose[]).filter((p) => purposes.includes(p)),
  })).filter((g) => g.purposes.length > 0);
}

// ---------------------------------------------------------------------------
// Space types (spaces.category)
// ---------------------------------------------------------------------------

/** Singular names, used in forms, badges and cards. */
export const CATEGORY_LABELS = {
  community_hall: "Community hall",
  classroom: "Classroom",
  meeting_room: "Meeting room",
  auditorium: "Auditorium",
  workshop_space: "Workshop space",
  training_centre: "Training centre",
  office_space: "Co-working or office space",
  open_ground: "Open ground",
  terrace: "Terrace or rooftop",
  library: "Library or reading room",
  studio: "Studio",
  kitchen: "Community kitchen",
  other: "Other space",
} satisfies Record<SpaceCategory, string>;

export type SpaceTypeCollectionId =
  | "community-halls"
  | "classrooms"
  | "meeting-rooms"
  | "auditoriums"
  | "workshops"
  | "coworking"
  | "training-centres"
  | "other-spaces";

/** Plural browsing collections shown on the homepage; each opens Explore Spaces with its category filter. */
export const SPACE_TYPE_COLLECTIONS: {
  id: SpaceTypeCollectionId;
  title: string;
  description: string;
  categories: SpaceCategory[];
}[] = [
  { id: "community-halls", title: "Community Halls", description: "Gatherings, celebrations and large meetings.", categories: ["community_hall"] },
  { id: "classrooms", title: "Classrooms", description: "Classes, tutoring and study circles.", categories: ["classroom"] },
  { id: "meeting-rooms", title: "Meeting Rooms", description: "Planning sessions and small groups.", categories: ["meeting_room"] },
  { id: "auditoriums", title: "Auditoriums", description: "Talks, screenings and performances.", categories: ["auditorium"] },
  { id: "workshops", title: "Workshops", description: "Hands-on making, crafts and repair.", categories: ["workshop_space"] },
  { id: "coworking", title: "Co-working Spaces", description: "Desks for start-ups, incubators and volunteers.", categories: ["office_space"] },
  { id: "training-centres", title: "Training Centres", description: "Computer labs and vocational training rooms.", categories: ["training_centre"] },
  {
    id: "other-spaces",
    title: "Other Community Spaces",
    description: "Grounds, terraces, libraries, studios and community kitchens.",
    categories: ["open_ground", "terrace", "library", "studio", "kitchen", "other"],
  },
];
