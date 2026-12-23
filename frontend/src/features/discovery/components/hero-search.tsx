import { MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SEARCH_COPY } from "@/lib/navigation";

/**
 * Homepage search. A plain GET form to Explore Spaces, so it works before
 * JavaScript loads. Labels are visible (not placeholder-only) and match the
 * Explore Spaces toolbar wording.
 */
export function HeroSearch() {
  return (
    <form
      action="/explore"
      method="get"
      role="search"
      aria-label="Search spaces"
      className="grid gap-px overflow-hidden rounded-lg border border-foreground/15 bg-foreground/15 shadow-[0_18px_40px_-24px] shadow-forest/40 sm:grid-cols-[1.25fr_1fr_auto]"
    >
      <label className="flex cursor-text flex-col gap-0.5 bg-card px-4 py-3 focus-within:bg-ivory focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset">
        <span className="text-xs font-semibold text-foreground">{SEARCH_COPY.whatLabel}</span>
        <span className="flex items-center gap-2">
          <Search className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            name="q"
            placeholder={SEARCH_COPY.whatPlaceholder}
            className="w-full min-w-0 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground"
          />
        </span>
      </label>
      <label className="flex cursor-text flex-col gap-0.5 bg-card px-4 py-3 focus-within:bg-ivory focus-within:ring-2 focus-within:ring-ring focus-within:ring-inset">
        <span className="text-xs font-semibold text-foreground">{SEARCH_COPY.whereLabel}</span>
        <span className="flex items-center gap-2">
          <MapPin className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
          <input
            name="location"
            placeholder={SEARCH_COPY.wherePlaceholder}
            className="w-full min-w-0 bg-transparent text-[0.95rem] outline-none placeholder:text-muted-foreground"
          />
        </span>
      </label>
      <div className="bg-card p-2">
        <Button type="submit" size="lg" className="h-full min-h-11 w-full px-6">
          <Search aria-hidden="true" /> {SEARCH_COPY.submit}
        </Button>
      </div>
    </form>
  );
}
