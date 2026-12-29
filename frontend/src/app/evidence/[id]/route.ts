import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { getSessionUser } from "@/lib/auth";
import { ROUTES, withNext } from "@/lib/navigation";
import { VERIFICATION_EVIDENCE_BUCKET } from "@/lib/supabase/storage";
import { isUuid } from "@/schemas/common";

const LINK_SECONDS = 60;

/**
 * Opens one piece of private evidence. The row and the file are both read as
 * the signed-in user, so Row Level Security decides; the link expires quickly.
 */
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  if (!(await getSessionUser())) return NextResponse.redirect(new URL(withNext(ROUTES.sessionEnded, `/evidence/${id}`), request.url));
  const notFound = () => new NextResponse("File not found.", { status: 404, headers: { "Cache-Control": "no-store" } });
  if (!isUuid(id)) return notFound();

  const supabase = await createClient();
  const { data: row } = await supabase.from("verification_evidence").select("storage_path").eq("id", id).maybeSingle();
  if (!row) return notFound();
  const { data, error } = await supabase.storage.from(VERIFICATION_EVIDENCE_BUCKET).createSignedUrl(row.storage_path, LINK_SECONDS);
  if (error || !data) {
    console.error("[evidence]", error?.message);
    return notFound();
  }
  const response = NextResponse.redirect(data.signedUrl);
  response.headers.set("Cache-Control", "no-store");
  response.headers.set("Referrer-Policy", "no-referrer");
  return response;
}
