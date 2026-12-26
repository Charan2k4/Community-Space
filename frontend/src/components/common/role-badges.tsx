import { Building2, Search, ShieldCheck, Warehouse, type LucideIcon } from "lucide-react";
import { cn } from "@/lib/utils";
import { ROLE_LABELS } from "@/lib/constants";
import type { AppRole } from "@/types/app";

const ORDER: AppRole[] = ["seeker", "owner", "organization_representative", "admin"];
const ICONS: Record<AppRole, LucideIcon> = {
  seeker: Search,
  owner: Warehouse,
  organization_representative: Building2,
  admin: ShieldCheck,
};

/**
 * The account's actual roles, read from the database (user_roles) on the server.
 * Display only: permissions are still enforced by Server Actions and RLS.
 */
export function RoleBadges({ roles, className, size = "md", label = "Your roles" }: { roles: AppRole[]; className?: string; size?: "sm" | "md"; label?: string }) {
  const sorted = ORDER.filter((r) => roles.includes(r));
  if (sorted.length === 0) return null;
  return (
    <ul className={cn("flex flex-wrap gap-1.5", className)} aria-label={label}>
      {sorted.map((role) => {
        const Icon = ICONS[role];
        return (
          <li
            key={role}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full bg-secondary font-medium text-secondary-foreground",
              size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
            )}
          >
            <Icon className={size === "sm" ? "size-3" : "size-3.5"} aria-hidden="true" />
            {ROLE_LABELS[role]}
          </li>
        );
      })}
    </ul>
  );
}
