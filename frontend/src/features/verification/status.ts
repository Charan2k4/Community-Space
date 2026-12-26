import type { SpaceWomenFeatures } from "@/types/app";

type VerificationFields = Pick<SpaceWomenFeatures, "verification_status" | "verified_until">;

/** Verified by an administrator and not expired. The only thing that may show the Platform Verified badge. */
export function isPlatformVerified(women: VerificationFields | null | undefined, now: Date = new Date()): boolean {
  return Boolean(women && women.verification_status === "verified" && women.verified_until && new Date(women.verified_until) > now);
}

export function isVerificationExpired(women: VerificationFields | null | undefined, now: Date = new Date()): boolean {
  return Boolean(women && women.verification_status === "verified" && !isPlatformVerified(women, now));
}

export const isOpenRequest = (status: string) => ["draft", "pending", "under_review", "changes_requested"].includes(status);
export const isEditableRequest = (status: string) => status === "draft" || status === "changes_requested";
