import "server-only";
import { createClient } from "@/lib/supabase/server";

export interface CommunityImpact {
  spacesShared: number;
  organizationsSupported: number;
  programmesHosted: number;
  peopleReached: number;
}

/**
 * Community Impact totals, counted in the database (get_community_impact).
 * Each definition is in docs/BOOKING_WORKFLOW.md. Null when they cannot be
 * loaded, so a failure is never shown as zero.
 */
export async function getCommunityImpact(): Promise<CommunityImpact | null> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("get_community_impact");
  const row = data?.[0];
  if (error || !row) {
    if (error) console.error("[impact]", error.message);
    return null;
  }
  return {
    spacesShared: Number(row.spaces_shared),
    organizationsSupported: Number(row.organizations_supported),
    programmesHosted: Number(row.programmes_hosted),
    peopleReached: Number(row.people_reached),
  };
}
