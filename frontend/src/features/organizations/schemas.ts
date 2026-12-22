import { z } from "zod";
import { emailSchema, optionalText, phoneSchema } from "@/schemas/common";

export const ORGANIZATION_TYPES = [
  "ngo",
  "housing_society",
  "college",
  "educational_institution",
  "community_organization",
  "other",
] as const;

export const MEMBERSHIP_ROLES = ["owner", "admin", "manager", "member"] as const;

export const organizationSchema = z.object({
  organizationName: z.string().trim().min(2, "Enter the organization's name.").max(160),
  organizationType: z.enum(ORGANIZATION_TYPES, "Choose the type of organization."),
  description: optionalText(4000),
  email: z.union([z.literal(""), emailSchema]),
  phone: phoneSchema,
  location: optionalText(200),
  website: z
    .string()
    .trim()
    .max(300)
    .refine((v) => v === "" || /^https?:\/\/[^\s.]+\.[^\s]+$/i.test(v), "Enter a full web address starting with https://"),
});
export type OrganizationInput = z.infer<typeof organizationSchema>;

export const addMemberSchema = z.object({
  organizationId: z.uuid(),
  email: emailSchema,
  role: z.enum(MEMBERSHIP_ROLES),
});
export type AddMemberInput = z.infer<typeof addMemberSchema>;
