import { BadgeCheck, HeartHandshake, Sparkles, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import type { WomenVerificationStatus } from "@/types/app";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface WomenBadgesProps {
  womenFriendly: boolean;
  womenOnly: boolean;
  womenLed: boolean;
  status: WomenVerificationStatus;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Women-focused labels. They are shown as "self-reported" unless the platform
 * has actually verified them (verification workflow arrives in Checkpoint 6).
 */
export function WomenBadges({ womenFriendly, womenOnly, womenLed, status, size = "sm", className }: WomenBadgesProps) {
  if (!womenFriendly && !womenOnly && !womenLed) return null;
  const verified = status === "verified";
  const base = cn(
    "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
    size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
  );
  const note = verified ? "Verified by the platform" : "Self-reported by the space provider (not yet verified)";

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {womenOnly ? (
        <Badge label="Women-only" icon={<Sparkles className="size-3" />} className={cn(base, "bg-women text-white")} note={note} verified={verified} />
      ) : womenFriendly ? (
        <Badge
          label="Women-friendly"
          icon={<HeartHandshake className="size-3" />}
          className={cn(base, "bg-women-soft text-women-foreground ring-1 ring-women/20")}
          note={note}
          verified={verified}
        />
      ) : null}
      {womenLed && (
        <Badge
          label="Women-led provider"
          icon={<UserRound className="size-3" />}
          className={cn(base, "bg-marigold-soft text-marigold-foreground ring-1 ring-marigold/30")}
          note={verified ? "Verified by the platform" : "Declared by the space provider"}
          verified={verified}
        />
      )}
    </div>
  );
}

function Badge({
  label,
  icon,
  className,
  note,
  verified,
}: {
  label: string;
  icon: React.ReactNode;
  className: string;
  note: string;
  verified: boolean;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={className} tabIndex={0}>
          {icon}
          {label}
          {verified && <BadgeCheck className="size-3" aria-label="verified" />}
          <span className="sr-only">. {note}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{note}</TooltipContent>
    </Tooltip>
  );
}
