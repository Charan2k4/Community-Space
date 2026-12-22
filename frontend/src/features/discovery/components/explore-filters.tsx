"use client";

import Form from "next/form";
import Link from "next/link";
import { useRef } from "react";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Checkbox } from "@/components/ui/checkbox";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Sheet, SheetContent, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  PRICE_TIER_LABELS,
  PURPOSE_LABELS,
  WOMEN_FOCUSED_PURPOSES,
  options,
} from "@/lib/constants";
import type { ExploreFilters } from "../search-params";

const WOMEN_FLAG_LABELS: Record<string, string> = {
  women_friendly: "Women-friendly",
  women_only: "Women-only",
  women_led: "Women-led provider",
  washroom: "Washroom available",
  childcare: "Childcare available",
  menstrual_hygiene: "Menstrual hygiene products",
  privacy: "Privacy features",
  security: "Security features",
};

interface Props {
  filters: ExploreFilters;
  today: string;
  activeCount: number;
}

export function ExploreFilterPanel({ filters, today, activeCount }: Props) {
  return (
    <>
      <div className="lg:hidden">
        <Sheet>
          <SheetTrigger asChild>
            <Button variant="outline" size="lg" className="w-full">
              <SlidersHorizontal /> Filters {activeCount > 0 && `(${activeCount})`}
            </Button>
          </SheetTrigger>
          <SheetContent side="left" className="w-[88vw] max-w-sm overflow-y-auto">
            <SheetHeader>
              <SheetTitle>Filters</SheetTitle>
            </SheetHeader>
            <div className="px-4 pb-6">
              <FilterForm filters={filters} today={today} autoSubmit={false} />
            </div>
          </SheetContent>
        </Sheet>
      </div>
      <aside className="hidden lg:block" aria-label="Filters">
        <div className="sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto pr-2">
          <FilterForm filters={filters} today={today} autoSubmit />
        </div>
      </aside>
    </>
  );
}

function FilterForm({ filters, today, autoSubmit }: { filters: ExploreFilters; today: string; autoSubmit: boolean }) {
  const formRef = useRef<HTMLFormElement>(null);
  const submit = () => {
    if (autoSubmit) formRef.current?.requestSubmit();
  };
  const womenPurposes = options(PURPOSE_LABELS).filter((o) => WOMEN_FOCUSED_PURPOSES.includes(o.value));
  const otherPurposes = options(PURPOSE_LABELS).filter((o) => !WOMEN_FOCUSED_PURPOSES.includes(o.value));

  return (
    <Form ref={formRef} action="/explore" className="space-y-6">
      {/* Keep search text, sort and collection when filters change */}
      {filters.q && <input type="hidden" name="q" value={filters.q} />}
      {filters.sort !== "relevance" && <input type="hidden" name="sort" value={filters.sort} />}
      {filters.collection && <input type="hidden" name="collection" value={filters.collection} />}

      <div className="flex items-center justify-between">
        <h2 className="font-sans text-base font-semibold tracking-normal">Filters</h2>
        <Link href={filters.q ? `/explore?q=${encodeURIComponent(filters.q)}` : "/explore"} className="text-sm text-primary hover:underline">
          Clear all
        </Link>
      </div>

      <FilterGroup title="Location">
        <Input
          name="location"
          defaultValue={filters.location}
          placeholder="City, neighbourhood or PIN"
          aria-label="Location"
          onBlur={submit}
        />
      </FilterGroup>

      <FilterGroup title="Availability">
        <Label htmlFor="date-filter" className="sr-only">Available on</Label>
        <Input id="date-filter" type="date" name="date" min={today} defaultValue={filters.date} onChange={submit} />
        <p className="text-xs text-muted-foreground">Show spaces with an open slot on this date.</p>
      </FilterGroup>

      <FilterGroup title="Minimum capacity">
        <Input
          type="number"
          name="capacity"
          min={1}
          inputMode="numeric"
          defaultValue={filters.capacity ?? ""}
          placeholder="e.g. 30 people"
          aria-label="Minimum capacity"
          onBlur={submit}
        />
      </FilterGroup>

      <CheckboxGroup title="Price" name="price" items={options(PRICE_TIER_LABELS)} selected={filters.price} onChange={submit} />

      <CheckboxGroup
        title="Women-focused"
        name="women"
        items={Object.entries(WOMEN_FLAG_LABELS).map(([value, label]) => ({ value, label }))}
        selected={filters.women}
        onChange={submit}
        tone="women"
      />

      <CheckboxGroup title="Space type" name="category" items={options(CATEGORY_LABELS)} selected={filters.category} onChange={submit} />

      <CheckboxGroup title="Women-focused activities" name="purpose" items={womenPurposes} selected={filters.purpose} onChange={submit} tone="women" />
      <CheckboxGroup title="Other activities" name="purpose" items={otherPurposes} selected={filters.purpose} onChange={submit} />

      <CheckboxGroup title="Facilities (all required)" name="facility" items={options(FACILITY_LABELS)} selected={filters.facility} onChange={submit} />

      <Button type="submit" className="w-full" size="lg">
        Apply filters
      </Button>
    </Form>
  );
}

function FilterGroup({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <fieldset className="space-y-2">
      <legend className="mb-2 text-sm font-medium">{title}</legend>
      {children}
    </fieldset>
  );
}

function CheckboxGroup({
  title,
  name,
  items,
  selected,
  onChange,
  tone,
}: {
  title: string;
  name: string;
  items: { value: string; label: string }[];
  selected: string[];
  onChange: () => void;
  tone?: "women";
}) {
  return (
    <FilterGroup title={title}>
      <div className="space-y-2">
        {items.map((item) => {
          const id = `${name}-${item.value}`;
          return (
            <div key={id} className="flex items-center gap-2.5">
              <Checkbox
                id={id}
                name={name}
                value={item.value}
                defaultChecked={selected.includes(item.value)}
                onCheckedChange={() => setTimeout(onChange, 0)}
                className={tone === "women" ? "data-[state=checked]:border-women data-[state=checked]:bg-women" : undefined}
              />
              <Label htmlFor={id} className="text-sm font-normal">
                {item.label}
              </Label>
            </div>
          );
        })}
      </div>
    </FilterGroup>
  );
}
