import type { LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  className,
}: {
  icon: LucideIcon;
  title: string;
  description?: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div
      className={cn(
        "flex flex-col items-start gap-1 border-y px-2 py-6 sm:flex-row sm:items-center sm:gap-5",
        className,
      )}
    >
      <Icon className="mb-2 size-6 shrink-0 text-primary sm:mb-0" aria-hidden="true" />
      <div className="min-w-0 flex-1">
        <h3 className="text-base font-semibold">{title}</h3>
        {description && <p className="mt-1 max-w-xl text-sm text-muted-foreground">{description}</p>}
      </div>
      {action && <div className="mt-4 flex shrink-0 flex-wrap gap-2 sm:mt-0">{action}</div>}
    </div>
  );
}
