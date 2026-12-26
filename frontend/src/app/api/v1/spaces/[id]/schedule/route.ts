import type { NextRequest } from "next/server";
import { z } from "zod";
import { apiData, apiError, getApiSpace, orUnavailable } from "@/features/api/v1";
import { getPublicSchedule } from "@/features/availability/queries";
import { addDaysToDate, todayInTimeZone } from "@/lib/format";
import { SCHEDULE_DAYS } from "@/lib/schedule";

const MAX_DAYS = 120;
const range = z.object({ from: z.iso.date(), to: z.iso.date() });

/** GET /api/v1/spaces/{id}/schedule?from=YYYY-MM-DD&to=YYYY-MM-DD: open, booked, pending and blocked times. */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return orUnavailable(async () => {
    const space = await getApiSpace(id);
    if (!space) return apiError(404, "not_found", "This space does not exist or is not public.");
    const query = request.nextUrl.searchParams;
    const from = query.get("from") ?? todayInTimeZone(space.timezone);
    const parsed = range.safeParse({ from, to: query.get("to") ?? (z.iso.date().safeParse(from).success ? addDaysToDate(from, SCHEDULE_DAYS) : "") });
    if (!parsed.success) return apiError(400, "invalid_dates", "Use from and to dates in the form YYYY-MM-DD.");
    if (parsed.data.to < parsed.data.from || parsed.data.to > addDaysToDate(parsed.data.from, MAX_DAYS)) {
      return apiError(400, "invalid_range", `Ask for up to ${MAX_DAYS} days, with "to" on or after "from".`);
    }
    const entries = await getPublicSchedule(space.id, parsed.data.from, parsed.data.to);
    return apiData(
      entries.map((e) => ({ kind: e.kind, date: e.slot_date, start: e.start_time.slice(0, 5), end: e.end_time.slice(0, 5) })),
      { ...parsed.data, timezone: space.timezone },
    );
  });
}
