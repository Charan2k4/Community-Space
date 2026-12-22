"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import { Field, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/shared/form-alert";
import { cancelBooking } from "../actions";

export function CancelBookingDialog({
  bookingId,
  requireReason,
  description,
  triggerLabel = "Cancel booking",
}: {
  bookingId: string;
  requireReason: boolean;
  description: string;
  triggerLabel?: string;
}) {
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const [reason, setReason] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  function submit() {
    if (requireReason && reason.trim().length < 3) {
      setError("Please tell the requester why you are cancelling.");
      return;
    }
    setError(null);
    startTransition(async () => {
      const r = await cancelBooking({ bookingId, reason });
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message);
      setOpen(false);
      router.refresh();
    });
  }

  return (
    <Dialog open={open} onOpenChange={(o) => !pending && setOpen(o)}>
      <DialogTrigger asChild>
        <Button variant="outline" className="w-full text-destructive hover:text-destructive">
          {triggerLabel}
        </Button>
      </DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <DialogTitle>Cancel this booking?</DialogTitle>
          <DialogDescription>{description}</DialogDescription>
        </DialogHeader>
        <Field>
          <FieldLabel htmlFor="cancel-reason">Reason {requireReason ? "" : "(optional)"}</FieldLabel>
          <Textarea id="cancel-reason" rows={3} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
        </Field>
        <FormAlert message={error} />
        <DialogFooter>
          <DialogClose asChild>
            <Button variant="outline" disabled={pending}>Keep booking</Button>
          </DialogClose>
          <Button variant="destructive" onClick={submit} disabled={pending}>
            {pending && <Loader2 className="animate-spin" />} Cancel booking
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
