"use client";

import { useState } from "react";
import { Input } from "@/components/ui/input";
import { CheckOption, NativeRadio } from "@/components/ui/native-controls";
import { ActionForm } from "@/components/common/action-form";
import { recordOutcome } from "../actions";

export function OutcomeForm({
  bookingId,
  capacity,
  recorded,
}: {
  bookingId: string;
  capacity: number | null;
  recorded: { tookPlace: boolean; attendees: number | null; community: boolean } | null;
}) {
  const [tookPlace, setTookPlace] = useState(recorded?.tookPlace ?? true);
  return (
    <ActionForm action={recordOutcome} submits={[{ label: recorded ? "Correct attendance" : "Record attendance", variant: recorded ? "outline" : "default" }]}>
      <input type="hidden" name="bookingId" value={bookingId} />
      <fieldset>
        <legend className="mb-2 text-sm font-medium">Did the activity take place?</legend>
        <div className="flex gap-5 text-sm">
          <label className="flex items-center gap-2">
            <NativeRadio name="tookPlace" value="yes" checked={tookPlace} onChange={() => setTookPlace(true)} /> Yes
          </label>
          <label className="flex items-center gap-2">
            <NativeRadio name="tookPlace" value="no" checked={!tookPlace} onChange={() => setTookPlace(false)} /> No
          </label>
        </div>
      </fieldset>
      {tookPlace && (
        <>
          <div className="space-y-1.5">
            <label htmlFor="actual-attendees" className="text-sm font-medium">How many people attended?</label>
            <Input id="actual-attendees" name="actualAttendees" type="number" inputMode="numeric" min={1} max={capacity ?? undefined} required defaultValue={recorded?.attendees ?? ""} />
          </div>
          <CheckOption
            name="communityProgramme"
            defaultChecked={recorded?.community ?? false}
            label="This was a community programme"
            description="For example a workshop, training, health camp or meeting for community benefit."
          />
        </>
      )}
    </ActionForm>
  );
}
