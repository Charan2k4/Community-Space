"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldLabel } from "@/components/ui/field";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/common/form-alert";
import { decideBooking } from "../actions";

export function DecisionPanel({ bookingId, hasConflict }: { bookingId: string; hasConflict: boolean }) {
  const router = useRouter();
  const [response, setResponse] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [choice, setChoice] = useState<"accepted" | "rejected" | null>(null);

  function decide(decision: "accepted" | "rejected") {
    setError(null);
    setChoice(decision);
    startTransition(async () => {
      const r = await decideBooking({ bookingId, decision, response });
      if (!r.ok) {
        setError(r.error);
        toast.error(r.error);
        return;
      }
      toast.success(r.message);
      router.refresh();
    });
  }

  return (
    <div className="space-y-4">
      <Field>
        <FieldLabel htmlFor="owner-response">Message to the requester (optional)</FieldLabel>
        <Textarea
          id="owner-response"
          rows={3}
          maxLength={1000}
          value={response}
          onChange={(e) => setResponse(e.target.value)}
          placeholder="e.g. Please collect the keys from the society office 15 minutes before."
        />
        <FieldDescription>Shown to the requester with your decision.</FieldDescription>
      </Field>
      <FormAlert message={error} />
      <div className="grid grid-cols-2 gap-2">
        <Button variant="outline" onClick={() => decide("rejected")} disabled={pending} className="h-10">
          {pending && choice === "rejected" ? <Loader2 className="animate-spin" /> : <X />} Reject
        </Button>
        <Button onClick={() => decide("accepted")} disabled={pending || hasConflict} className="h-10">
          {pending && choice === "accepted" ? <Loader2 className="animate-spin" /> : <Check />} Accept
        </Button>
      </div>
      {hasConflict && (
        <p className="text-xs text-muted-foreground">
          Accepting is disabled because this time overlaps a booking you already accepted.
        </p>
      )}
    </div>
  );
}
