import { z } from "zod";
import { optionalText, phoneSchema } from "@/schemas/common";

export const profileSchema = z.object({
  fullName: z.string().trim().min(2, "Enter your full name.").max(120),
  phone: phoneSchema,
  generalLocation: optionalText(120),
});
export type ProfileInput = z.infer<typeof profileSchema>;

export const ADDABLE_ROLES = ["owner", "organization_representative"] as const;
export const addRoleSchema = z.object({ role: z.enum(ADDABLE_ROLES) });
