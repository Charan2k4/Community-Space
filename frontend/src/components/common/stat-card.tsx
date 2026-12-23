import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

const TONES = {
  default: "bg-secondary text-secondary-foreground",
  warning: "bg-warning-soft text-warning-foreground",
  success: "bg-success-soft text-success",
  women: "bg-women-soft text-women-foreground",
} as const;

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
    <div className={cn("flex items-center gap-4 rounded-lg border bg-card p-4 transition-colors", href && "hover:border-primary/40")}>
      <div className={cn("grid size-10 shrink-0 place-items-center rounded-md", TONES[tone])}>
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl leading-tight font-semibold tabular-nums">{value}</div>
        <div className="truncate text-sm text-muted-foreground">{label}</div>
        {hint && <div className="truncate text-xs text-muted-foreground">{hint}</div>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-lg focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}
