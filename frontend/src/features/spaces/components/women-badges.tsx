import { BadgeCheck, HeartHandshake, Sparkles, UserRound } from "lucide-react";
import { cn } from "@/lib/utils";
import { Tooltip, TooltipContent, TooltipTrigger } from "@/components/ui/tooltip";

interface WomenBadgesProps {
  womenFriendly: boolean;
  womenOnly: boolean;
  womenLed: boolean;
  /** Reviewed by an administrator and not expired (see features/verification/status). */
  verified: boolean;
  size?: "sm" | "md";
  className?: string;
}

/**
 * Four labels with four meanings:
 *  - Women-friendly, Women-only, Women-led provider: what the PROVIDER declares;
 *  - Platform Verified: the platform team reviewed the checklist and evidence.
 * The declared labels look the same either way, so a declaration can never be
 * mistaken for a check. The full meaning is in the tooltip and read aloud.
 */
export function WomenBadges({ womenFriendly, womenOnly, womenLed, verified, size = "sm", className }: WomenBadgesProps) {
  if (!womenFriendly && !womenOnly && !womenLed) return null;
  const base = cn(
    "inline-flex items-center gap-1 rounded-full font-medium whitespace-nowrap",
    size === "sm" ? "px-2 py-0.5 text-[11px]" : "px-2.5 py-1 text-xs",
  );
  const note = "Declared by the space provider";

  return (
    <div className={cn("flex flex-wrap gap-1.5", className)}>
      {womenOnly ? (
        <Badge label="Women-only" icon={<Sparkles className="size-3" />} className={cn(base, "bg-women text-white")} note={note} />
      ) : womenFriendly ? (
        <Badge
          label="Women-friendly"
          icon={<HeartHandshake className="size-3" />}
          className={cn(base, "bg-women-soft text-women-foreground ring-1 ring-women/20")}
          note={note}
        />
      ) : null}
      {womenLed && (
        <Badge
          label="Women-led provider"
          icon={<UserRound className="size-3" />}
          className={cn(base, "bg-women-led-soft text-women-led-foreground ring-1 ring-women-led/40")}
          note={note}
        />
      )}
      {verified && (
        <Badge
          label="Platform Verified"
          icon={<BadgeCheck className="size-3" />}
          className={cn(base, "bg-primary text-primary-foreground")}
          note="The platform team reviewed the provider's checklist and evidence. This is not a guarantee of safety."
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
}: {
  label: string;
  icon: React.ReactNode;
  className: string;
  note: string;
}) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span className={className} tabIndex={0}>
          {icon}
          {label}
          <span className="sr-only">. {note}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent>{note}</TooltipContent>
    </Tooltip>
  );
}
