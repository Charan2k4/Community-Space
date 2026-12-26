import { notFound, redirect } from "next/navigation";
import { getVerificationRequest } from "@/features/verification/queries";
import { requireUser } from "@/lib/auth";
import { ROUTES } from "@/lib/navigation";
import { isUuid } from "@/schemas/common";

/** Notifications refer to a request; providers manage it on the listing's Verification tab. */
export default async function VerificationRedirect({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await requireUser(`/dashboard/verifications/${id}`);
  const request = isUuid(id) ? await getVerificationRequest(id) : null;
  if (!request) notFound();
  redirect(`${ROUTES.mySpaces}/${request.space_id}/verification`);
}
