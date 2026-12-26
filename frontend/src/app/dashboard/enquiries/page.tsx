import type { Metadata } from "next";
import Link from "next/link";
import { MessageCircleQuestion } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Textarea } from "@/components/ui/textarea";
import { ActionForm } from "@/components/common/action-form";
import { EmptyState } from "@/components/common/empty-state";
import { LinkTabs } from "@/components/common/link-tabs";
import { PageHeader } from "@/components/common/page-header";
import { replyToEnquiry } from "@/features/enquiries/actions";
import { getReceivedEnquiries, getSentEnquiries } from "@/features/enquiries/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { formatDateTime } from "@/lib/format";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = { title: PAGE_NAMES.enquiries };

export default async function EnquiriesPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const user = await requireUser(ROUTES.enquiries);
  const sp = await searchParams;
  const isProvider = hasRole(user, "owner") || hasRole(user, "organization_representative");
  const received = isProvider && sp.view !== "sent";
  const items = received ? await getReceivedEnquiries(user.id) : await getSentEnquiries(user.id);

  return (
    <div className="max-w-3xl space-y-6">
      <PageHeader title={PAGE_NAMES.enquiries} description="Questions about spaces, before or instead of a booking request." />
      {isProvider && (
        <LinkTabs
          label="Received or sent"
          tabs={[
            { href: ROUTES.enquiries, label: "About your spaces", active: received },
            { href: `${ROUTES.enquiries}?view=sent`, label: "Sent by you", active: !received },
          ]}
        />
      )}
      {items.length === 0 ? (
        <EmptyState
          icon={MessageCircleQuestion}
          title="No enquiries yet"
          description={received ? "When someone asks about one of your spaces, you can answer here." : "Open a space and choose “Ask a question” to write to its provider."}
          action={!received && <Button asChild><Link href={ROUTES.explore}>{PAGE_NAMES.explore}</Link></Button>}
        />
      ) : (
        <ul className="space-y-4">
          {items.map((e) => (
            <li key={e.id} className="space-y-3 rounded-lg border bg-card p-5">
              <div className="flex flex-wrap items-baseline justify-between gap-2 text-sm">
                <span className="font-semibold">
                  {e.spaces?.listing_status === "published" ? <Link href={`/spaces/${e.spaces.id}`} className="hover:underline">{e.spaces.space_name}</Link> : (e.spaces?.space_name ?? "Space no longer available")}
                </span>
                <span className="text-muted-foreground">{e.sender ? `${e.sender}, ` : ""}{formatDateTime(e.created_at)}</span>
              </div>
              <p className="break-words whitespace-pre-line">{e.message}</p>
              {e.reply ? (
                <div className="border-l-2 border-primary pl-4">
                  <p className="text-sm font-medium">Reply{e.replied_at && <span className="font-normal text-muted-foreground">, {formatDateTime(e.replied_at)}</span>}</p>
                  <p className="break-words whitespace-pre-line">{e.reply}</p>
                </div>
              ) : received ? (
                <ActionForm action={replyToEnquiry} submits={[{ label: "Send reply" }]} className="space-y-3">
                  <input type="hidden" name="enquiryId" value={e.id} />
                  <Textarea name="reply" rows={2} required minLength={2} maxLength={1000} aria-label={`Reply about ${e.spaces?.space_name ?? "this space"}`} placeholder="Your reply" />
                </ActionForm>
              ) : (
                <p className="text-sm text-muted-foreground">Waiting for a reply.</p>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
