import { MapPin, Search } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

/** Plain GET form so search works even before JavaScript loads. */
export function HeroSearch() {
  return (
    <form action="/explore" method="get" role="search" className="flex flex-col gap-2 rounded-2xl border bg-card p-2 shadow-lg shadow-primary/5 sm:flex-row">
      <label className="relative flex-1">
        <span className="sr-only">What are you planning?</span>
        <Search className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input name="q" placeholder="Workshop, meeting, training…" className="h-11 border-0 pl-9 shadow-none focus-visible:ring-0" />
      </label>
      <div className="hidden w-px bg-border sm:block" />
      <label className="relative flex-1">
        <span className="sr-only">Where?</span>
        <MapPin className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
        <Input name="location" placeholder="City or neighbourhood" className="h-11 border-0 pl-9 shadow-none focus-visible:ring-0" />
      </label>
      <Button type="submit" className="h-11 px-5 text-sm">
        <Search /> Find spaces
      </Button>
    </form>
  );
}
