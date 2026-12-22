"use client";

import { useOptimistic, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Heart } from "lucide-react";
import { toast } from "sonner";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import { toggleFavorite } from "../actions";

export function FavoriteButton({
  spaceId,
  initialFavorited,
  signedIn,
  variant = "icon",
  className,
}: {
  spaceId: string;
  initialFavorited: boolean;
  signedIn: boolean;
  variant?: "icon" | "button";
  className?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [favorited, setOptimistic] = useOptimistic(initialFavorited);

  function onClick(e: React.MouseEvent) {
    e.preventDefault();
    e.stopPropagation();
    if (!signedIn) {
      router.push(`/login?next=${encodeURIComponent(`/spaces/${spaceId}`)}`);
      return;
    }
    startTransition(async () => {
      setOptimistic(!favorited);
      const result = await toggleFavorite(spaceId);
      if (!result.ok) toast.error(result.error);
      else toast.success(result.message);
    });
  }

  const label = favorited ? "Remove from favourites" : "Save to favourites";

  if (variant === "button") {
    return (
      <Button variant="outline" size="lg" onClick={onClick} disabled={pending} aria-pressed={favorited} className={className}>
        <Heart className={cn(favorited && "fill-women text-women")} />
        {favorited ? "Saved" : "Save"}
      </Button>
    );
  }

  return (
    <button
      type="button"
      onClick={onClick}
      disabled={pending}
      aria-pressed={favorited}
      aria-label={label}
      title={label}
      className={cn(
        "grid size-9 place-items-center rounded-full bg-background/90 shadow-sm ring-1 ring-black/5 backdrop-blur transition hover:scale-105 focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none disabled:opacity-60",
        className,
      )}
    >
      <Heart className={cn("size-4.5", favorited ? "fill-women text-women" : "text-foreground/70")} />
    </button>
  );
}
