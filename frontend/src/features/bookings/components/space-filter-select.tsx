"use client";

import { useRouter } from "next/navigation";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

export function SpaceFilterSelect({ spaces, value, status }: { spaces: { id: string; name: string }[]; value: string; status: string }) {
  const router = useRouter();
  return (
    <Select
      value={value}
      onValueChange={(v) => {
        const p = new URLSearchParams({ status });
        if (v !== "all") p.set("space", v);
        router.replace(`/dashboard/bookings?${p}`, { scroll: false });
      }}
    >
      <SelectTrigger className="h-9 w-full md:w-64" aria-label="Filter by space">
        <SelectValue />
      </SelectTrigger>
      <SelectContent>
        <SelectItem value="all">All spaces</SelectItem>
        {spaces.map((s) => (
          <SelectItem key={s.id} value={s.id}>{s.name}</SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
