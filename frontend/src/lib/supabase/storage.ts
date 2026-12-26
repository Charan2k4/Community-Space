import { env } from "@/lib/env";

export const SPACE_PHOTOS_BUCKET = "space-photos";
export const PROFILE_PHOTOS_BUCKET = "profile-photos";

/** Private bucket: open files only through short-lived signed URLs. */
export const VERIFICATION_EVIDENCE_BUCKET = "verification-evidence";
export const EVIDENCE_MAX_BYTES = 5 * 1024 * 1024;
export const EVIDENCE_MIME_TYPES = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;

export const PHOTO_MAX_BYTES = 5 * 1024 * 1024; // matches the bucket limit
export const PROFILE_PHOTO_MAX_BYTES = 2 * 1024 * 1024;
export const PHOTO_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export const MAX_PHOTOS_PER_SPACE = 10;

/** Public URL of an object in a public bucket (no network call). */
export function publicStorageUrl(bucket: string, path: string | null | undefined): string | null {
  if (!path) return null;
  const encoded = path.split("/").map(encodeURIComponent).join("/");
  return `${env.supabaseUrl}/storage/v1/object/public/${bucket}/${encoded}`;
}

export function spacePhotoUrl(path: string | null | undefined) {
  return publicStorageUrl(SPACE_PHOTOS_BUCKET, path);
}

export function profilePhotoUrl(path: string | null | undefined) {
  return publicStorageUrl(PROFILE_PHOTOS_BUCKET, path);
}

export function fileExtensionFor(mime: string): string {
  switch (mime) {
    case "image/png":
      return "png";
    case "image/webp":
      return "webp";
    case "application/pdf":
      return "pdf";
    default:
      return "jpg";
  }
}
