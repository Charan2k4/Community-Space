import { CheckCircle2, Clock3, Ban, XCircle, Eye, EyeOff, FileEdit, Archive, Hourglass } from "lucide-react";
import { cn } from "@/lib/utils";
import { BOOKING_STATUS_LABELS, LISTING_STATUS_LABELS, VERIFICATION_LABELS } from "@/lib/constants";
import type { BookingStatus, ListingStatus, VerificationStatus } from "@/types/app";

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

const bookingStyles: Record<BookingStatus, string> = {
  pending: "bg-warning-soft text-marigold-foreground",
  accepted: "bg-success-soft text-success",
  rejected: "bg-destructive/10 text-destructive",
  cancelled: "bg-muted text-muted-foreground",
};

const bookingIcons = { pending: Clock3, accepted: CheckCircle2, rejected: XCircle, cancelled: Ban };

export function BookingStatusBadge({ status, expired, className }: { status: BookingStatus; expired?: boolean; className?: string }) {
  if (status === "pending" && expired) {
    return (
      <span className={cn(pill, "bg-muted text-muted-foreground", className)}>
        <Hourglass className="size-3" aria-hidden="true" /> Expired
      </span>
    );
  }
  const Icon = bookingIcons[status];
  return (
    <span className={cn(pill, bookingStyles[status], className)}>
      <Icon className="size-3" aria-hidden="true" /> {BOOKING_STATUS_LABELS[status]}
    </span>
  );
}

const listingStyles: Record<ListingStatus, string> = {
  draft: "bg-secondary text-secondary-foreground",
  published: "bg-success-soft text-success",
  unpublished: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
};
const listingIcons = { draft: FileEdit, published: Eye, unpublished: EyeOff, archived: Archive };

export function ListingStatusBadge({ status, className }: { status: ListingStatus; className?: string }) {
  const Icon = listingIcons[status];
  return (
    <span className={cn(pill, listingStyles[status], className)}>
      <Icon className="size-3" aria-hidden="true" /> {LISTING_STATUS_LABELS[status]}
    </span>
  );
}

export function OrgVerificationBadge({ status }: { status: VerificationStatus }) {
  return (
    <span
      className={cn(
        pill,
        status === "verified" ? "bg-success-soft text-success" : "bg-muted text-muted-foreground",
      )}
    >
      {status === "verified" && <CheckCircle2 className="size-3" aria-hidden="true" />}
      {VERIFICATION_LABELS[status]}
    </span>
  );
}
