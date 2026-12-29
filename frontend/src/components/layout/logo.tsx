import Link from "next/link";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

/**
 * The brand mark: a community hall seen from the front, with a taller hall, a
 * wing on each side and one open, arched entrance. Three strokes only, so it
 * stays clear at 16 px. app/icon.svg, app/apple-icon.png and app/favicon.ico are
 * the same drawing: run `node scripts/make-icons.mjs` after changing it.
 */
export function CommunityHallMark({ className }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden="true">
      <path d="M2.5 19.5h19" />
      <path d="M7 19.5V8l5-3.5L17 8v11.5M7 11.5H4v8M17 11.5h3v8" />
      <path d="M10 19.5v-4a2 2 0 0 1 4 0v4" />
    </svg>
  );
}

/** The mark on its green tile, with the name set in the heading serif. `tone="inverse"` is for dark backgrounds. */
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
    <Link href="/" className={cn("inline-flex min-w-0 items-center gap-2 rounded-md", className)} aria-label={`${APP_NAME} home`}>
      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary text-primary-foreground">
        <CommunityHallMark className="size-5.5" />
      </span>
      {!compact && (
        <span className={cn("font-heading text-base leading-[1.05] min-[440px]:text-lg min-[440px]:whitespace-nowrap", inverse ? "text-forest-foreground" : "text-foreground")}>
          Community <span className={inverse ? "text-forest-foreground/80" : "text-primary"}>Space Bank</span>
        </span>
      )}
    </Link>
  );
}
