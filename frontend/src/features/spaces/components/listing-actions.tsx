"use client";

import { useTransition } from "react";
import { useRouter } from "next/navigation";
import { Eye, EyeOff, FileEdit, Loader2, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { ConfirmAction } from "@/components/common/confirm-action";
import type { ListingStatus } from "@/types/app";
import { deleteSpace, setListingStatus } from "../actions";

export function ListingActions({ spaceId, status, canPublish }: { spaceId: string; status: ListingStatus; canPublish: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();

  function change(next: "published" | "unpublished" | "draft") {
    startTransition(async () => {
      const r = await setListingStatus(spaceId, next);
      if (r.ok) {
        toast.success(r.message);
        router.refresh();
      } else toast.error(r.error);
    });
  }

  if (status === "archived") {
    return <p className="text-sm text-muted-foreground">This listing is archived and kept only for booking history.</p>;
  }

  return (
    <div className="flex flex-wrap gap-2">
      {status !== "published" ? (
        <Button onClick={() => change("published")} disabled={pending || !canPublish}>
          {pending ? <Loader2 className="animate-spin" /> : <Eye />} Publish
        </Button>
      ) : (
        <Button variant="outline" onClick={() => change("unpublished")} disabled={pending}>
          {pending ? <Loader2 className="animate-spin" /> : <EyeOff />} Unpublish
        </Button>
      )}
      {status === "unpublished" && (
        <Button variant="ghost" onClick={() => change("draft")} disabled={pending}>
          <FileEdit /> Move to drafts
        </Button>
      )}
      <ConfirmAction
        trigger={
          <Button variant="ghost" className="text-destructive hover:text-destructive">
            <Trash2 /> Delete
          </Button>
        }
        title="Delete this listing?"
        description={
          <div className="space-y-2">
            <p>Listings without any booking history are deleted permanently along with their photos.</p>
            <p>
              If the space has past or cancelled bookings it is <strong>archived</strong> instead, so both sides keep
              their records, and any pending requests are cancelled. Spaces with upcoming accepted bookings can&apos;t be
              deleted. Cancel those bookings first.
            </p>
          </div>
        }
        confirmLabel="Delete listing"
        destructive
        action={() => deleteSpace(spaceId)}
        onSuccess={(data) => {
          router.push(data.result === "deleted" ? "/dashboard/spaces" : `/dashboard/spaces/${spaceId}`);
          router.refresh();
        }}
      />
    </div>
  );
}
