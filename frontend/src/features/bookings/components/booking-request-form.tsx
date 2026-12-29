"use client";

import { useEffect, useMemo, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { format, parseISO } from "date-fns";
import { CalendarDays, Loader2, Send } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { CheckOption, NativeSelect } from "@/components/ui/native-controls";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { Textarea } from "@/components/ui/textarea";
import { useBookingDate } from "@/features/availability/components/booking-date-context";
import { CalendarLegend, StateCalendar } from "@/features/availability/components/state-calendar";
import { FormAlert } from "@/components/common/form-alert";
import { formatTime, formatTimeRange } from "@/lib/format";
import { ACTIVITY_GROUPS, PURPOSE_LABELS } from "@/lib/taxonomy";
import { datesWithFreeTime, endTimeOptions, freeWindowsForDate, startTimeOptions } from "@/lib/schedule";
import type { ScheduleEntry, SpacePurpose } from "@/types/app";
import { requestBooking } from "../actions";
import { bookingRequestSchema, type BookingRequestInput } from "../schemas";

interface Props {
  spaceId: string;
  capacity: number;
  resources: string[];
  suitablePurposes: SpacePurpose[];
  schedule: ScheduleEntry[];
  /** Today's date and the current minute of the day, in the space's time zone. */
  today: string;
  nowMinutes: number;
  lastDate: string;
  organizations: { id: string; name: string }[];
}

export function BookingRequestForm({ spaceId, capacity, resources, suitablePurposes, schedule, today, nowMinutes, lastDate, organizations }: Props) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [serverError, setServerError] = useState<string | null>(null);
  const [calendarOpen, setCalendarOpen] = useState(false);

  // Times before "now + 30 minutes" today are not offered.
  const cutoff = useMemo(() => ({ [today]: Math.ceil((nowMinutes + 30) / 30) * 30 }), [today, nowMinutes]);
  const availableDates = useMemo(() => datesWithFreeTime(schedule, 30, cutoff), [schedule, cutoff]);
  const availableSet = useMemo(() => new Set(availableDates), [availableDates]);

  const form = useForm<BookingRequestInput>({
    resolver: zodResolver(bookingRequestSchema),
    defaultValues: {
      spaceId,
      bookingDate: "",
      startTime: "",
      endTime: "",
      purpose: suitablePurposes[0] ?? "workshop",
      activityDescription: "",
      expectedAttendees: Math.min(10, capacity),
      resourcesRequired: [],
      additionalNote: "",
      organizationId: null,
    },
  });
  const { register, control, handleSubmit, setValue, formState } = form;
  const [bookingDate, startTime] = useWatch({ control, name: ["bookingDate", "startTime"] });

  const windows = useMemo(
    () => (bookingDate ? freeWindowsForDate(schedule, bookingDate, cutoff[bookingDate]) : []),
    [schedule, bookingDate, cutoff],
  );
  const starts = useMemo(() => startTimeOptions(windows), [windows]);
  const ends = useMemo(() => (startTime ? endTimeOptions(windows, startTime) : []), [windows, startTime]);

  // Other people's undecided requests for this day: worth knowing, but they hold nothing.
  const pendingThatDay = schedule.filter((e) => e.kind === "pending" && e.slot_date === bookingDate);

  // A day chosen in the availability calendar on the same page.
  const { date: requestedDate } = useBookingDate();
  useEffect(() => {
    if (!requestedDate || !availableSet.has(requestedDate)) return;
    setValue("bookingDate", requestedDate, { shouldValidate: true });
    setValue("startTime", "");
    setValue("endTime", "");
  }, [requestedDate, availableSet, setValue]);

  // The space's own activities first, then every other activity by taxonomy group.
  const purposeGroups = useMemo(() => {
    const suitable = ACTIVITY_GROUPS.flatMap((g) => (g.purposes as readonly SpacePurpose[]).filter((p) => suitablePurposes.includes(p)));
    const others = ACTIVITY_GROUPS.map((g) => ({
      label: g.title,
      purposes: (g.purposes as readonly SpacePurpose[]).filter((p) => !suitablePurposes.includes(p)),
    })).filter((g) => g.purposes.length > 0);
    return [...(suitable.length ? [{ label: "Suitable for this space", purposes: suitable }] : []), ...others];
  }, [suitablePurposes]);

  if (availableDates.length === 0) {
    return (
      <div className="rounded-lg border border-dashed p-4 text-sm text-muted-foreground">
        There are no open time slots in the next few weeks. Save this space to your favourites and check back later.
      </div>
    );
  }

  const onSubmit = handleSubmit((values) => {
    setServerError(null);
    startTransition(async () => {
      const result = await requestBooking(values);
      if (!result.ok) {
        setServerError(result.error);
        toast.error(result.error);
        return;
      }
      toast.success(result.message ?? "Request sent.");
      router.push(`/dashboard/requests/${result.data.id}?sent=1`);
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Controller
          control={control}
          name="bookingDate"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="booking-date">Date</FieldLabel>
              <Popover open={calendarOpen} onOpenChange={setCalendarOpen}>
                <PopoverTrigger asChild>
                  <Button id="booking-date" type="button" variant="outline" className="h-10 justify-start font-normal" aria-invalid={fieldState.invalid}>
                    <CalendarDays className="text-muted-foreground" />
                    {field.value ? format(parseISO(field.value), "EEE, d MMM yyyy") : "Choose an available date"}
                  </Button>
                </PopoverTrigger>
                <PopoverContent className="block w-80 max-w-[calc(100vw-2rem)] space-y-3 p-3" align="start" aria-label="Choose a date">
                  <StateCalendar
                    schedule={schedule}
                    today={today}
                    lastDate={lastDate}
                    cutoffMinutes={cutoff[today]}
                    selected={field.value || null}
                    onSelect={(date) => {
                      field.onChange(date);
                      setValue("startTime", "");
                      setValue("endTime", "");
                      setCalendarOpen(false);
                    }}
                    selectable={["available", "pending"]}
                    className="p-0 [--cell-size:--spacing(9)]"
                  />
                  <CalendarLegend />
                </PopoverContent>
              </Popover>
              <FieldDescription>
                {pendingThatDay.length > 0
                  ? `Someone has also asked for ${pendingThatDay.map((e) => formatTimeRange(e.start_time, e.end_time)).join(", ")}. You can still request any free time.`
                  : "Only dates with open slots can be selected."}
              </FieldDescription>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <div className="grid grid-cols-2 gap-3">
          <Controller
            control={control}
            name="startTime"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="start-time">Start</FieldLabel>
                <NativeSelect
                  id="start-time"
                  value={field.value}
                  onChange={(ev) => {
                    field.onChange(ev.currentTarget.value);
                    setValue("endTime", "");
                  }}
                  onBlur={field.onBlur}
                  disabled={!bookingDate}
                  aria-invalid={fieldState.invalid}
                >
                  <option value="" disabled>
                    --:--
                  </option>
                  {starts.map((t) => (
                    <option key={t} value={t}>{formatTime(t)}</option>
                  ))}
                </NativeSelect>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Controller
            control={control}
            name="endTime"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="end-time">End</FieldLabel>
                <NativeSelect
                  id="end-time"
                  value={field.value}
                  onChange={(ev) => field.onChange(ev.currentTarget.value)}
                  onBlur={field.onBlur}
                  disabled={!startTime}
                  aria-invalid={fieldState.invalid}
                >
                  <option value="" disabled>
                    --:--
                  </option>
                  {ends.map((t) => (
                    <option key={t} value={t}>{formatTime(t)}</option>
                  ))}
                </NativeSelect>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
        </div>

        <Controller
          control={control}
          name="purpose"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="purpose">Purpose</FieldLabel>
              <NativeSelect
                id="purpose"
                value={field.value}
                onChange={(ev) => field.onChange(ev.currentTarget.value as SpacePurpose)}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid}
              >
                {purposeGroups.map((g) => (
                  <optgroup key={g.label} label={g.label}>
                    {g.purposes.map((p) => (
                      <option key={p} value={p}>{PURPOSE_LABELS[p]}</option>
                    ))}
                  </optgroup>
                ))}
              </NativeSelect>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />

        <Field data-invalid={Boolean(formState.errors.activityDescription)}>
          <FieldLabel htmlFor="activity">About your activity</FieldLabel>
          <Textarea
            id="activity"
            rows={3}
            placeholder="e.g. Weekly tailoring class for 15 women from the neighbourhood SHG."
            aria-invalid={Boolean(formState.errors.activityDescription)}
            {...register("activityDescription")}
          />
          <FieldError errors={[formState.errors.activityDescription]} />
        </Field>

        <Field data-invalid={Boolean(formState.errors.expectedAttendees)}>
          <FieldLabel htmlFor="attendees">Expected attendees</FieldLabel>
          <Input
            id="attendees"
            type="number"
            inputMode="numeric"
            min={1}
            max={capacity}
            aria-invalid={Boolean(formState.errors.expectedAttendees)}
            {...register("expectedAttendees", { valueAsNumber: true })}
          />
          <FieldDescription>This space holds up to {capacity} people.</FieldDescription>
          <FieldError errors={[formState.errors.expectedAttendees]} />
        </Field>

        {resources.length > 0 && (
          <Controller
            control={control}
            name="resourcesRequired"
            render={({ field }) => (
              <fieldset className="space-y-1">
                <legend className="mb-1 text-sm font-medium">Resources you need</legend>
                {resources.map((r) => (
                  <CheckOption
                    key={r}
                    variant="row"
                    name="resourcesRequired"
                    value={r}
                    label={r}
                    checked={field.value.includes(r)}
                    onBlur={field.onBlur}
                    onChange={(ev) =>
                      field.onChange(ev.currentTarget.checked ? [...field.value, r] : field.value.filter((x) => x !== r))
                    }
                  />
                ))}
              </fieldset>
            )}
          />
        )}

        {organizations.length > 0 && (
          <Controller
            control={control}
            name="organizationId"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="on-behalf">Requesting on behalf of</FieldLabel>
                <NativeSelect
                  id="on-behalf"
                  value={field.value ?? "self"}
                  onChange={(ev) => field.onChange(ev.currentTarget.value === "self" ? null : ev.currentTarget.value)}
                  onBlur={field.onBlur}
                >
                  <option value="self">Myself</option>
                  {organizations.map((o) => (
                    <option key={o.id} value={o.id}>{o.name}</option>
                  ))}
                </NativeSelect>
              </Field>
            )}
          />
        )}

        <Field data-invalid={Boolean(formState.errors.additionalNote)}>
          <FieldLabel htmlFor="note">Note for the provider (optional)</FieldLabel>
          <Textarea id="note" rows={2} placeholder="Anything else they should know?" {...register("additionalNote")} />
          <FieldError errors={[formState.errors.additionalNote]} />
        </Field>
      </FieldGroup>

      <FormAlert message={serverError} />

      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending ? <Loader2 className="animate-spin" /> : <Send />}
        {pending ? "Sending request…" : "Request booking"}
      </Button>
      <p className="text-center text-xs text-muted-foreground">
        You won&apos;t be charged anything here. The provider reviews your request first.
      </p>
    </form>
  );
}
