import { z } from "zod";
import { optionalText } from "@/schemas/common";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  PRICING_UNIT_LABELS,
  PRIVACY_FEATURE_LABELS,
  PURPOSE_LABELS,
  SECURITY_FEATURE_LABELS,
} from "@/lib/constants";
import type {
  PrivacyFeature,
  SecurityFeature,
  SpaceCategory,
  SpaceFacility,
  SpacePurpose,
  PricingUnit,
} from "@/types/app";

const keys = <T extends string>(labels: Record<T, string>) => Object.keys(labels) as [T, ...T[]];

export const CATEGORIES = keys<SpaceCategory>(CATEGORY_LABELS);
export const PURPOSES = keys<SpacePurpose>(PURPOSE_LABELS);
export const FACILITIES = keys<SpaceFacility>(FACILITY_LABELS);
export const PRICING_UNITS = keys<PricingUnit>(PRICING_UNIT_LABELS);
export const PRIVACY_FEATURES = keys<PrivacyFeature>(PRIVACY_FEATURE_LABELS);
export const SECURITY_FEATURES = keys<SecurityFeature>(SECURITY_FEATURE_LABELS);
export const PRICING_TYPES = ["free", "discounted", "paid"] as const;
/** What a provider may ask for. The database decides whether the change is allowed. */
export const EDITABLE_STATUSES = ["draft", "pending_approval", "published", "unpublished"] as const;

const coordinate = (min: number, max: number) =>
  z.number().min(min).max(max).nullable();

export const spaceDetailsSchema = z
  .object({
    spaceName: z.string().trim().min(3, "Use at least 3 characters.").max(120),
    category: z.enum(CATEGORIES, "Choose a category."),
    description: z
      .string()
      .trim()
      .min(20, "Describe the space in at least 20 characters.")
      .max(5000),
    address: z.string().trim().min(5, "Enter the street address.").max(300),
    neighbourhood: z.string().trim().min(2, "Enter the neighbourhood or locality.").max(120),
    city: z.string().trim().min(2, "Enter the city.").max(120),
    state: z.string().trim().min(2, "Enter the state.").max(120),
    postalCode: z
      .string()
      .trim()
      .regex(/^[A-Za-z0-9 -]{3,12}$/, "Enter a valid postal code."),
    latitude: coordinate(-90, 90),
    longitude: coordinate(-180, 180),
    capacity: z
      .number("Enter the capacity.")
      .int("Capacity must be a whole number.")
      .min(1, "Capacity must be at least 1.")
      .max(100000),
    suitablePurposes: z.array(z.enum(PURPOSES)).min(1, "Choose at least one suitable activity."),
    facilities: z.array(z.enum(FACILITIES)),
    resources: z
      .array(z.string().trim().min(1).max(80, "Keep each resource under 80 characters."))
      .max(30, "Add at most 30 resources."),
    pricingType: z.enum(PRICING_TYPES),
    priceAmount: z.number("Enter a price.").positive("The price must be above zero.").max(10_000_000).nullable(),
    pricingUnit: z.enum(PRICING_UNITS).nullable(),
    usageRules: optionalText(4000),
    timezone: z.string().min(1).max(64),
    organizationId: z.uuid().nullable(),
  })
  .superRefine((v, ctx) => {
    if (v.pricingType !== "free") {
      if (v.priceAmount === null || Number.isNaN(v.priceAmount)) {
        ctx.addIssue({ code: "custom", path: ["priceAmount"], message: "Enter the price for paid or discounted spaces." });
      }
      if (v.pricingUnit === null) {
        ctx.addIssue({ code: "custom", path: ["pricingUnit"], message: "Choose what the price is charged per." });
      }
    }
    if ((v.latitude === null) !== (v.longitude === null)) {
      ctx.addIssue({ code: "custom", path: ["longitude"], message: "Enter both latitude and longitude, or neither." });
    }
  });
export type SpaceDetailsInput = z.infer<typeof spaceDetailsSchema>;

export const womenFeaturesSchema = z.object({
  womenFriendly: z.boolean(),
  womenOnly: z.boolean(),
  womenLedProvider: z.boolean(),
  washroomAvailable: z.boolean(),
  childcareAvailable: z.boolean(),
  menstrualHygieneAvailable: z.boolean(),
  privacyFeatures: z.array(z.enum(PRIVACY_FEATURES)),
  securityFeatures: z.array(z.enum(SECURITY_FEATURES)),
});
export type WomenFeaturesInput = z.infer<typeof womenFeaturesSchema>;

export const spaceFormSchema = z.object({
  details: spaceDetailsSchema,
  women: womenFeaturesSchema,
});
export type SpaceFormInput = z.infer<typeof spaceFormSchema>;

export const listingStatusSchema = z.object({
  spaceId: z.uuid(),
  status: z.enum(EDITABLE_STATUSES),
});

export const photoRecordSchema = z.object({
  spaceId: z.uuid(),
  storagePath: z.string().min(10).max(500),
});

export const photoOrderSchema = z.object({
  spaceId: z.uuid(),
  orderedIds: z.array(z.uuid()).max(10),
});
