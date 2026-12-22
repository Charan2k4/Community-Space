import "server-only";
import { createClient } from "@/lib/supabase/server";
import { EXPLORE_PAGE_SIZE } from "@/lib/constants";
import type { SearchResult } from "@/types/app";
import { toRpcArgs, type ExploreFilters } from "./search-params";

export interface SearchOutcome {
  results: SearchResult[];
  total: number;
  totalPages: number;
  error: string | null;
}

/** Runs the database search (filtering, sorting and paging all happen in PostgreSQL). */
export async function searchSpaces(filters: ExploreFilters): Promise<SearchOutcome> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_spaces", toRpcArgs(filters));
  if (error) {
    console.error("[search]", error.message);
    return { results: [], total: 0, totalPages: 0, error: "Search is temporarily unavailable. Please try again." };
  }
  const results = (data ?? []) as SearchResult[];
  const total = Number(results[0]?.total_count ?? 0);
  return { results, total, totalPages: Math.ceil(total / EXPLORE_PAGE_SIZE), error: null };
}

/** Published spaces listed by one organisation (public organisation page). */
export async function getOrganizationSpaces(organizationId: string): Promise<SearchResult[]> {
  const supabase = await createClient();
  const { data, error } = await supabase.rpc("search_spaces", {
    p_organization_id: organizationId,
    p_sort: "newest",
    p_limit: 50,
    p_offset: 0,
  });
  if (error) {
    console.error("[organization spaces]", error.message);
    return [];
  }
  return (data ?? []) as SearchResult[];
}
