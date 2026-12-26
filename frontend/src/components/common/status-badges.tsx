import { CheckCircle2, Clock3, Ban, XCircle, EyeOff, FileEdit, Archive, Hourglass, PencilLine } from "lucide-react";
import { cn } from "@/lib/utils";
import {
  BOOKING_STATUS_LABELS,
  LISTING_STATUS_LABELS,
  REPORT_STATUS_LABELS,
  VERIFICATION_LABELS,
  VERIFICATION_REQUEST_LABELS,
} from "@/lib/constants";
import type { BookingStatus, ListingStatus, ReportStatus, VerificationRequestStatus, VerificationStatus } from "@/types/app";

const pill = "inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium whitespace-nowrap";

const bookingStyles: Record<BookingStatus, string> = {
  pending: "bg-warning-soft text-warning-foreground",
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
  pending_approval: "bg-warning-soft text-warning-foreground",
  changes_requested: "bg-warning-soft text-warning-foreground",
  rejected: "bg-destructive/10 text-destructive",
  published: "bg-success-soft text-success",
  unpublished: "bg-muted text-muted-foreground",
  archived: "bg-muted text-muted-foreground",
};
const listingIcons = {
  draft: FileEdit,
  pending_approval: Clock3,
  changes_requested: PencilLine,
  rejected: XCircle,
  published: CheckCircle2,
  unpublished: EyeOff,
  archived: Archive,
};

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

const verificationStyles: Record<VerificationRequestStatus, string> = {
  draft: "bg-secondary text-secondary-foreground",
  pending: "bg-warning-soft text-warning-foreground",
  under_review: "bg-warning-soft text-warning-foreground",
  changes_requested: "bg-warning-soft text-warning-foreground",
  verified: "bg-success-soft text-success",
  rejected: "bg-destructive/10 text-destructive",
  withdrawn: "bg-muted text-muted-foreground",
};

/** `expired` is a verified request whose validity has run out. */
export function VerificationRequestBadge({ status, expired }: { status: VerificationRequestStatus; expired?: boolean }) {
  return (
    <span className={cn(pill, expired ? "bg-muted text-muted-foreground" : verificationStyles[status])}>
      {expired ? "Verification expired" : VERIFICATION_REQUEST_LABELS[status]}
    </span>
  );
}

const reportStyles: Record<ReportStatus, string> = {
  submitted: "bg-warning-soft text-warning-foreground",
  under_review: "bg-secondary text-secondary-foreground",
  resolved: "bg-success-soft text-success",
  dismissed: "bg-muted text-muted-foreground",
};

export function ReportStatusBadge({ status }: { status: ReportStatus }) {
  return <span className={cn(pill, reportStyles[status])}>{REPORT_STATUS_LABELS[status]}</span>;
}
