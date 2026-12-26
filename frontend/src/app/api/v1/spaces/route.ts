import type { NextRequest } from "next/server";
import { apiData, apiError, toSpaceSummary } from "@/features/api/v1";
import { searchSpaces } from "@/features/discovery/queries";
import { parseExploreParams } from "@/features/discovery/search-params";

/** GET /api/v1/spaces: the same search, with the same query parameters, as Explore Spaces. */
export async function GET(request: NextRequest) {
  const filters = parseExploreParams(Object.fromEntries(request.nextUrl.searchParams));
  const result = await searchSpaces(filters);
  if (result.error) return apiError(503, "search_unavailable", result.error);
  return apiData(result.results.map(toSpaceSummary), { page: filters.page ?? 1, total: result.total, totalPages: result.totalPages });
}
