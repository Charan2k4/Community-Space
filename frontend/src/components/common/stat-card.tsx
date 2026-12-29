import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  default: "text-primary",
  warning: "text-warning-foreground",
  success: "text-success",
  women: "text-women-foreground",
} as const;

/** One figure under a thin rule. */
export function StatCard({
  label,
  value,
  icon: Icon,
  href,
  tone = "default",
  hint,
}: {
  label: string;
  value: number | string;
  icon: LucideIcon;
  href?: string;
  tone?: keyof typeof TONES;
  hint?: string;
}) {
  const body = (
    <div className={cn("flex items-center gap-3 border-t py-3 transition-colors", href && "group-hover:border-primary")}>
      <Icon className={cn("size-5 shrink-0", TONES[tone])} aria-hidden="true" />
      <div className="min-w-0">
        <div className="text-xl leading-tight font-semibold tabular-nums">{value}</div>
        <div className="truncate text-sm text-muted-foreground">{label}</div>
        {hint && <div className="truncate text-xs text-muted-foreground">{hint}</div>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="group block focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}
