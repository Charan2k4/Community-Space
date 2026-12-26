import { z } from "zod";
import { optionalText } from "@/schemas/common";
import { EVIDENCE_MAX_BYTES, EVIDENCE_MIME_TYPES } from "@/lib/supabase/storage";

export const CLAIMS = ["women_friendly", "women_only"] as const;
export const ANSWERS = ["yes", "partly", "no", "not_applicable"] as const;
export const VERIFICATION_DECISIONS = ["verified", "changes_requested", "rejected"] as const;

export const startVerificationSchema = z.object({ spaceId: z.uuid(), claim: z.enum(CLAIMS, "Choose what should be verified.") });

export const verificationAnswersSchema = z.object({
  requestId: z.uuid(),
  note: optionalText(2000),
  answers: z.array(
    z.object({
      item_key: z.string().regex(/^[a-z][a-z0-9_]{2,60}$/),
      answer: z.enum(ANSWERS),
      details: optionalText(1500),
    }),
  ),
});

export const evidenceSchema = z.object({
  requestId: z.uuid(),
  itemKey: z.string().regex(/^[a-z][a-z0-9_]{2,60}$/),
  storagePath: z.string().min(10).max(300),
  fileName: z.string().trim().min(1).max(200),
  mimeType: z.enum(EVIDENCE_MIME_TYPES, "Use a JPG, PNG, WebP or PDF file."),
  sizeBytes: z.number().int().min(1).max(EVIDENCE_MAX_BYTES, "Files must be under 5 MB."),
});
export type EvidenceInput = z.infer<typeof evidenceSchema>;

export const verificationDecisionSchema = z
  .object({
    requestId: z.uuid(),
    decision: z.enum(VERIFICATION_DECISIONS, "Choose a decision."),
    comments: optionalText(2000),
    missing: z.array(z.string().max(60)).max(50),
    validMonths: z.coerce.number().int().min(1).max(36),
  })
  .refine((v) => v.decision === "verified" || v.comments !== "", {
    path: ["comments"],
    message: "Tell the provider the reason for this decision.",
  });

/** Reads `answer_<key>` / `details_<key>` pairs; unanswered items are left out so a draft can be saved. */
export function answersFromFormData(formData: FormData) {
  const answers: { item_key: string; answer: string; details: string }[] = [];
  for (const [name, value] of formData.entries()) {
    if (!name.startsWith("answer_") || typeof value !== "string" || value === "") continue;
    const key = name.slice("answer_".length);
    answers.push({ item_key: key, answer: value, details: String(formData.get(`details_${key}`) ?? "") });
  }
  return answers;
}
