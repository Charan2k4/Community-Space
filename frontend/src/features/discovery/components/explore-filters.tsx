"use client";

import Form from "next/form";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckOption } from "@/components/ui/native-controls";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { CATEGORY_LABELS, FACILITY_LABELS, PRICE_TIER_LABELS, options } from "@/lib/constants";
import { ACTIVITY_GROUPS, PURPOSE_LABELS } from "@/lib/taxonomy";
import { cn } from "@/lib/utils";
import { WOMEN_FILTER_LABELS, WOMEN_FLAGS, exploreHref, filtersKey, type ExploreFilters } from "../search-params";

type ListKey = "price" | "women" | "category" | "purpose" | "facility";

interface Props {
  filters: ExploreFilters;
  today: string;
  activeCount: number;
}

/**
 * Filter panel. Every checkbox reflects the URL: after any navigation (a chip
 * removed, Clear all, back button) the panel re-syncs from the filters the
 * page was rendered with, so what is ticked is always what was queried.
 */
export function ExploreFilterPanel({ filters, today, activeCount }: Props) {
  const [sheetOpen, setSheetOpen] = useState(false);
  return (
    <>
      <div className="lg:hidden">
        <Sheet open={sheetOpen} onOpenChange={setSheetOpen}>
          <SheetTrigger asChild>
            <Button variant="outline" size="lg" className="w-full">
              <SlidersHorizontal /> Filters {activeCount > 0 && `(${activeCount})`}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[90vw] max-w-sm gap-0 overflow-y-auto bg-background p-0">
            <SheetHeader className="border-b px-5 py-4">
              <SheetTitle>Filters</SheetTitle>
              <SheetDescription className="sr-only">Choose filters, then apply them.</SheetDescription>
            </SheetHeader>
            <div className="px-5 py-5">
              <FilterForm filters={filters} today={today} autoApply={false} onApplied={() => setSheetOpen(false)} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-3 pb-6">
          <FilterForm filters={filters} today={today} autoApply />
        </div>
      </aside>
    </>
  );
}

function FilterForm({
  filters,
  today,
  autoApply,
  onApplied,
}: {
  filters: ExploreFilters;
  today: string;
  autoApply: boolean;
  onApplied?: () => void;
}) {
  const router = useRouter();
  const key = filtersKey(filters);
  const [draft, setDraft] = useState(filters);
  const [syncedKey, setSyncedKey] = useState(key);
  // Re-sync with the URL whenever the applied filters change (adjusting state
  // during render keeps keyboard focus, unlike remounting the form).
  if (key !== syncedKey) {
    setSyncedKey(key);
    setDraft(filters);
  }

  const apply = (next: ExploreFilters) => {
    if (autoApply) router.push(exploreHref(next, { page: null, collection: null }), { scroll: false });
  };

  const toggle = (name: ListKey, value: string, checked: boolean) => {
    const current = draft[name] as string[];
    const nextValues = checked ? [...current, value] : current.filter((v) => v !== value);
    const next = { ...draft, [name]: nextValues } as ExploreFilters;
    setDraft(next);
    apply(next);
  };

  const listOptions = (name: ListKey, items: { value: string; label: string }[], tone: "default" | "women" = "default") =>
    items.map((item) => (
      <CheckOption
        key={item.value}
        variant="row"
        tone={tone}
        name={name}
        value={item.value}
        label={item.label}
        checked={(draft[name] as string[]).includes(item.value)}
        onChange={(e) => toggle(name, item.value, e.currentTarget.checked)}
      />
    ));

  return (
    <Form action="/explore" scroll={false} className="space-y-7" onSubmit={() => onApplied?.()}>
      {/* Search text, location and sort live in the toolbar; keep them when filters change. */}
      {draft.q && <input type="hidden" name="q" value={draft.q} />}
      {draft.location && <input type="hidden" name="location" value={draft.location} />}
      {draft.sort !== "relevance" && <input type="hidden" name="sort" value={draft.sort} />}

      <FilterGroup title="Available on">
        <Label htmlFor={`date-filter-${autoApply ? "d" : "m"}`} className="sr-only">
          Available on
        </Label>
        <Input
          id={`date-filter-${autoApply ? "d" : "m"}`}
          type="date"
          name="date"
          min={today}
          value={draft.date}
          onChange={(e) => {
            const next = { ...draft, date: e.currentTarget.value };
            setDraft(next);
            apply(next);
          }}
        />
        <p className="text-xs text-muted-foreground">Spaces with an open slot on this date.</p>
      </FilterGroup>

      <FilterGroup title="Minimum capacity">
        <Input
          type="number"
          name="capacity"
          min={1}
          inputMode="numeric"
          value={draft.capacity ?? ""}
          placeholder="e.g. 30 people"
          aria-label="Minimum capacity"
          onChange={(e) => {
            const n = Number.parseInt(e.currentTarget.value, 10);
            setDraft({ ...draft, capacity: Number.isFinite(n) && n > 0 ? n : null });
          }}
          onBlur={() => {
            if (draft.capacity !== filters.capacity) apply(draft);
          }}
          onKeyDown={(e) => {
            if (e.key === "Enter" && autoApply) {
              e.preventDefault();
              apply(draft);
            }
          }}
        />
      </FilterGroup>

      <FilterGroup title="Price">{listOptions("price", options(PRICE_TIER_LABELS))}</FilterGroup>

      <FilterGroup
        title="Women-focused"
        tone="women"
        hint="Declared by space providers, except Platform Verified, which our team decides."
      >
        {listOptions(
          "women",
          WOMEN_FLAGS.map((flag) => ({ value: flag, label: WOMEN_FILTER_LABELS[flag] })),
          "women",
        )}
      </FilterGroup>

      <FilterGroup title="Space type">{listOptions("category", options(CATEGORY_LABELS))}</FilterGroup>

      <div className="space-y-5">
        <p className="text-sm font-semibold">Activities</p>
        {ACTIVITY_GROUPS.map((group) => (
          <FilterGroup key={group.id} title={group.title} tone={group.tone} nested>
            {listOptions(
              "purpose",
              group.purposes.map((p) => ({ value: p, label: PURPOSE_LABELS[p] })),
              group.tone,
            )}
          </FilterGroup>
        ))}
      </div>

      <FilterGroup title="Facilities" hint="Spaces must have every facility you tick.">
        {listOptions("facility", options(FACILITY_LABELS))}
      </FilterGroup>

      <Button type="submit" className={cn("w-full", autoApply && "sr-only focus:not-sr-only")} size="lg">
        Apply filters
      </Button>
    </Form>
  );
}

function FilterGroup({
  title,
  hint,
  tone = "default",
  nested = false,
  children,
}: {
  title: string;
  hint?: string;
  tone?: "default" | "women";
  nested?: boolean;
  children: React.ReactNode;
}) {
  return (
    <fieldset className={cn("space-y-1", tone === "women" && "border-l-2 border-women/60 pl-3")}>
      <legend className={cn("mb-1.5", nested ? "text-xs font-semibold tracking-wide text-muted-foreground uppercase" : "text-sm font-semibold", tone === "women" && "text-women-foreground")}>
        {title}
      </legend>
      {hint && <p className="mb-2 text-xs text-muted-foreground">{hint}</p>}
      {children}
    </fieldset>
  );
}
