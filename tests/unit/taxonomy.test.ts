import { describe, expect, it } from "vitest";
import { Constants } from "@/types/database.types";
import {
  ACTIVITY_GROUPS,
  CATEGORY_LABELS,
  PURPOSE_LABELS,
  SPACE_TYPE_COLLECTIONS,
  WOMEN_FOCUSED_PURPOSES,
  activityGroupOf,
  groupPurposes,
} from "@/lib/taxonomy";
import { CATEGORIES, PURPOSES } from "@/features/spaces/schemas";

const DB_PURPOSES = Constants.public.Enums.space_purpose;
const DB_CATEGORIES = Constants.public.Enums.space_category;

describe("activity taxonomy (one list for the form, Explore Spaces and the space page)", () => {
  it("places every database activity in exactly one group", () => {
    const grouped = ACTIVITY_GROUPS.flatMap((g) => [...g.purposes]);
    expect(new Set(grouped).size).toBe(grouped.length);
    expect([...grouped].sort()).toEqual([...DB_PURPOSES].sort());
  });

  it("has a label for every database activity, and the form accepts exactly those values", () => {
    expect(Object.keys(PURPOSE_LABELS).sort()).toEqual([...DB_PURPOSES].sort());
    expect([...PURPOSES].sort()).toEqual([...DB_PURPOSES].sort());
  });

  it("shows 'Other activities' once, as an option (not also as a group title)", () => {
    const labels = Object.values(PURPOSE_LABELS).filter((l) => l === "Other activities");
    expect(labels).toHaveLength(1);
    expect(ACTIVITY_GROUPS.map((g) => g.title)).not.toContain("Other activities");
  });

  it("has no duplicate labels", () => {
    const labels = Object.values(PURPOSE_LABELS);
    expect(new Set(labels).size).toBe(labels.length);
  });

  it("contains the requested groups and activities", () => {
    const byGroup = Object.fromEntries(ACTIVITY_GROUPS.map((g) => [g.id, g.purposes.map((p) => PURPOSE_LABELS[p])]));
    expect(byGroup.general).toEqual(
      expect.arrayContaining(["Community meetings", "Educational workshops", "Training programmes", "Cultural activities", "Networking events", "Other activities"]),
    );
    expect(byGroup.women).toEqual([
      "Skill development",
      "Financial literacy",
      "Vocational training",
      "Entrepreneurship workshops",
      "Self-help group meetings",
      "Women's networking",
      "Awareness programmes",
    ]);
    expect(byGroup.ngo).toEqual(
      expect.arrayContaining(["NGO workshops", "Community outreach", "Social awareness programmes", "Incubator and mentoring activities"]),
    );
  });

  it("keeps existing stored values valid (backward compatible)", () => {
    for (const legacy of ["meeting", "workshop", "training", "skill_development", "self_help_group", "awareness_programme", "health_camp", "other"]) {
      expect(DB_PURPOSES).toContain(legacy);
    }
  });

  it("derives the women-focused list from the women group", () => {
    expect(WOMEN_FOCUSED_PURPOSES).toEqual([...ACTIVITY_GROUPS.find((g) => g.id === "women")!.purposes]);
    expect(activityGroupOf("financial_literacy").id).toBe("women");
    expect(activityGroupOf("ngo_workshop").id).toBe("ngo");
  });

  it("groups a listing's activities in taxonomy order and drops empty groups", () => {
    const groups = groupPurposes(["other", "ngo_workshop", "meeting"]);
    expect(groups.map((g) => g.group.id)).toEqual(["general", "ngo"]);
    expect(groups[0].purposes).toEqual(["meeting", "other"]);
  });
});

describe("space types", () => {
  it("has a label for every database category, and the form accepts exactly those values", () => {
    expect(Object.keys(CATEGORY_LABELS).sort()).toEqual([...DB_CATEGORIES].sort());
    expect([...CATEGORIES].sort()).toEqual([...DB_CATEGORIES].sort());
  });

  it("covers every category in exactly one homepage collection (8 collections)", () => {
    expect(SPACE_TYPE_COLLECTIONS).toHaveLength(8);
    const covered = SPACE_TYPE_COLLECTIONS.flatMap((c) => c.categories);
    expect(new Set(covered).size).toBe(covered.length);
    expect([...covered].sort()).toEqual([...DB_CATEGORIES].sort());
  });
});
