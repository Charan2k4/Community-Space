import Link from "next/link";
import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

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
  tone?: "default" | "warning" | "success" | "women";
  hint?: string;
}) {
  const tones = {
    default: "bg-accent text-accent-foreground",
    warning: "bg-warning-soft text-marigold-foreground",
    success: "bg-success-soft text-success",
    women: "bg-women-soft text-women-foreground",
  };
  const body = (
    <div className="flex items-center gap-4 rounded-2xl border bg-card p-4 transition-colors hover:border-primary/30">
      <div className={cn("grid size-11 shrink-0 place-items-center rounded-xl", tones[tone])}>
        <Icon className="size-5" aria-hidden="true" />
      </div>
      <div className="min-w-0">
        <div className="text-2xl font-semibold tabular-nums">{value}</div>
        <div className="truncate text-sm text-muted-foreground">{label}</div>
        {hint && <div className="truncate text-xs text-muted-foreground/80">{hint}</div>}
      </div>
    </div>
  );
  return href ? (
    <Link href={href} className="block rounded-2xl focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none">
      {body}
    </Link>
  ) : (
    body
  );
}
