import Link from "next/link";
import { cn } from "@/lib/utils";
import { APP_NAME } from "@/lib/constants";

/** Logo placeholder: a simple "open door" mark + wordmark. Replace with final branding later. */
export function Logo({ className, compact = false }: { className?: string; compact?: boolean }) {
  return (
    <Link href="/" className={cn("group inline-flex items-center gap-2.5", className)} aria-label={`${APP_NAME} home`}>
      <span className="grid size-9 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm transition-transform group-hover:-rotate-3">
        <svg viewBox="0 0 24 24" fill="none" className="size-5" aria-hidden="true">
          <path d="M4 21V9.5L12 4l8 5.5V21" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <path d="M9.5 21v-6.5h5V21" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
          <circle cx="13.4" cy="17.6" r="0.9" fill="currentColor" />
        </svg>
      </span>
      {!compact && (
        <span className="font-heading text-lg leading-none font-semibold tracking-tight">
          Community<span className="text-primary"> Space Bank</span>
        </span>
      )}
    </Link>
  );
}
