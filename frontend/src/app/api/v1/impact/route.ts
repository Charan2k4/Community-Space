import { apiData, apiError } from "@/features/api/v1";
import { getCommunityImpact } from "@/features/impact/queries";

/** GET /api/v1/impact: the Community Impact totals shown on the homepage. */
export async function GET() {
  const impact = await getCommunityImpact();
  return impact ? apiData(impact) : apiError(503, "unavailable", "The totals could not be loaded. Try again shortly.");
}
