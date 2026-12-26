import Link from "next/link";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

/**
 * Wordmark: an "open door" mark and the name set in the heading serif.
 * `tone="inverse"` is for dark (forest) backgrounds.
 */
export function Logo({
  className,
  compact = false,
  tone = "default",
}: {
  className?: string;
  compact?: boolean;
  tone?: "default" | "inverse";
}) {
  const inverse = tone === "inverse";
  return (
    <Link href="/" className={cn("inline-flex items-center gap-2.5 rounded-md", className)} aria-label={`${APP_NAME} home`}>
      <span
        className={cn(
          "grid size-9 shrink-0 place-items-center rounded-lg",
          inverse ? "bg-forest-foreground text-forest" : "bg-primary text-primary-foreground",
        )}
      >
        <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
          <path d="M4 21V9.5L12 4l8 5.5V21" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 21v-6.5h5V21" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="13.4" cy="17.6" r="0.9" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className={cn("font-heading text-xl leading-none", inverse ? "text-forest-foreground" : "text-foreground")}>
          Community <span className={inverse ? "text-forest-foreground/80" : "text-primary"}>Space Bank</span>
        </span>
      )}
    </Link>
  );
}
