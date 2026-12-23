"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Save, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { CheckOption, NativeRadio, NativeSelect, NativeSwitch } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/common/form-alert";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  PRICING_TYPE_LABELS,
  PRICING_UNIT_LABELS,
  PRIVACY_FEATURE_LABELS,
  SECURITY_FEATURE_LABELS,
  TIMEZONE_OPTIONS,
} from "@/lib/constants";
import { ACTIVITY_GROUPS, PURPOSE_LABELS } from "@/lib/taxonomy";
import { createSpace, updateSpace } from "../actions";
import {
  CATEGORIES,
  FACILITIES,
  PRICING_TYPES,
  PRICING_UNITS,
  PRIVACY_FEATURES,
  SECURITY_FEATURES,
  spaceFormSchema,
  type SpaceFormInput,
} from "../schemas";

const PRICING_HINTS: Record<(typeof PRICING_TYPES)[number], string> = {
  free: "No charge. Great for community causes.",
  discounted: "A reduced community rate for NGOs and groups.",
  paid: "Your regular rate. Low prices are tagged \"low cost\".",
};

const numberOrNull = (v: unknown) => (v === "" || v === null || v === undefined ? null : Number(v));

export function SpaceForm({
  mode,
  spaceId,
  defaults,
  organizations,
  canListPersonally,
}: {
  mode: "create" | "edit";
  spaceId?: string;
  defaults: SpaceFormInput;
  organizations: { id: string; name: string }[];
  canListPersonally: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [submitKind, setSubmitKind] = useState<"draft" | "publish" | "save">("save");
  const [serverError, setServerError] = useState<string | null>(null);

  const form = useForm<SpaceFormInput>({ resolver: zodResolver(spaceFormSchema), defaultValues: defaults, mode: "onTouched" });
  const { register, control, handleSubmit, setValue, formState } = form;
  const e = formState.errors.details;
  const w = formState.errors.women;
  const pricingType = useWatch({ control, name: "details.pricingType" });
  const womenOnly = useWatch({ control, name: "women.womenOnly" });

  const submit = (kind: "draft" | "publish" | "save") =>
    handleSubmit(
      (values) => {
        setServerError(null);
        setSubmitKind(kind);
        startTransition(async () => {
          const payload = { ...values, publish: kind === "publish" };
          if (mode === "create") {
            const r = await createSpace(payload);
            if (!r.ok) {
              setServerError(r.error);
              toast.error(r.error);
              return;
            }
            toast.success(r.message);
            router.push(`/dashboard/spaces/${r.data.id}?created=1`);
          } else {
            const r = await updateSpace(spaceId!, payload);
            if (!r.ok) {
              setServerError(r.error);
              toast.error(r.error);
              return;
            }
            toast.success(r.message);
            form.reset(values);
            router.refresh();
          }
        });
      },
      () => {
        toast.error("Please fix the highlighted fields.");
        // Move focus to the first invalid field for keyboard and screen-reader users.
        requestAnimationFrame(() => document.querySelector<HTMLElement>("[aria-invalid='true']")?.focus());
      },
    );

  return (
    <form onSubmit={submit(mode === "create" ? "publish" : "save")} noValidate>
      <Section title="The basics" description="What is the space and what is it like?">
        <FieldGroup className="gap-4">
          <Field data-invalid={Boolean(e?.spaceName)}>
            <FieldLabel htmlFor="spaceName">Space name</FieldLabel>
            <Input id="spaceName" placeholder="e.g. Sunrise Society Community Hall" aria-invalid={Boolean(e?.spaceName)} {...register("details.spaceName")} />
            <FieldError errors={[e?.spaceName]} />
          </Field>
          <Controller
            control={control}
            name="details.category"
            render={({ field, fieldState }) => (
              <Field data-invalid={fieldState.invalid}>
                <FieldLabel htmlFor="category">Type of space</FieldLabel>
                <NativeSelect
                  id="category"
                  containerClassName="sm:w-72"
                  value={field.value}
                  onChange={(ev) => field.onChange(ev.currentTarget.value)}
                  onBlur={field.onBlur}
                  aria-invalid={fieldState.invalid}
                >
                  {CATEGORIES.map((c) => (
                    <option key={c} value={c}>{CATEGORY_LABELS[c]}</option>
                  ))}
                </NativeSelect>
                <FieldError errors={[fieldState.error]} />
              </Field>
            )}
          />
          <Field data-invalid={Boolean(e?.description)}>
            <FieldLabel htmlFor="description">Description</FieldLabel>
            <Textarea
              id="description"
              rows={5}
              placeholder="Size, layout, lighting, access, what makes it suitable for community use…"
              aria-invalid={Boolean(e?.description)}
              {...register("details.description")}
            />
            <FieldError errors={[e?.description]} />
          </Field>
          {organizations.length > 0 && (
            <Controller
              control={control}
              name="details.organizationId"
              render={({ field }) => (
                <Field>
                  <FieldLabel htmlFor="organizationId">Listed by</FieldLabel>
                  <NativeSelect
                    id="organizationId"
                    containerClassName="sm:w-72"
                    value={field.value ?? "personal"}
                    onChange={(ev) => field.onChange(ev.currentTarget.value === "personal" ? null : ev.currentTarget.value)}
                    onBlur={field.onBlur}
                  >
                    {canListPersonally && <option value="personal">Me (personal listing)</option>}
                    {organizations.map((o) => (
                      <option key={o.id} value={o.id}>{o.name}</option>
                    ))}
                  </NativeSelect>
                  <FieldDescription>Organisation listings can be managed by its admins and space managers.</FieldDescription>
                </Field>
              )}
            />
          )}
        </FieldGroup>
      </Section>

      <Section title="Location" description="Only the neighbourhood and city are public. The street address is shared after a booking is accepted.">
        <FieldGroup className="gap-4">
          <Field data-invalid={Boolean(e?.address)}>
            <FieldLabel htmlFor="address">Street address</FieldLabel>
            <Input id="address" autoComplete="street-address" aria-invalid={Boolean(e?.address)} {...register("details.address")} />
            <FieldError errors={[e?.address]} />
          </Field>
          <div className="grid gap-4 sm:grid-cols-2">
            <Field data-invalid={Boolean(e?.neighbourhood)}>
              <FieldLabel htmlFor="neighbourhood">Neighbourhood / locality</FieldLabel>
              <Input id="neighbourhood" aria-invalid={Boolean(e?.neighbourhood)} {...register("details.neighbourhood")} />
              <FieldError errors={[e?.neighbourhood]} />
            </Field>
            <Field data-invalid={Boolean(e?.city)}>
              <FieldLabel htmlFor="city">City</FieldLabel>
              <Input id="city" autoComplete="address-level2" aria-invalid={Boolean(e?.city)} {...register("details.city")} />
              <FieldError errors={[e?.city]} />
            </Field>
            <Field data-invalid={Boolean(e?.state)}>
              <FieldLabel htmlFor="state">State</FieldLabel>
              <Input id="state" autoComplete="address-level1" aria-invalid={Boolean(e?.state)} {...register("details.state")} />
              <FieldError errors={[e?.state]} />
            </Field>
            <Field data-invalid={Boolean(e?.postalCode)}>
              <FieldLabel htmlFor="postalCode">PIN / postal code</FieldLabel>
              <Input id="postalCode" autoComplete="postal-code" aria-invalid={Boolean(e?.postalCode)} {...register("details.postalCode")} />
              <FieldError errors={[e?.postalCode]} />
            </Field>
          </div>
          <details className="rounded-lg border px-4 py-3 text-sm [&_summary]:cursor-pointer">
            <summary className="font-medium">Map coordinates (optional)</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(e?.latitude)}>
                <FieldLabel htmlFor="latitude">Latitude</FieldLabel>
                <Input id="latitude" type="number" step="any" inputMode="decimal" aria-invalid={Boolean(e?.latitude)} {...register("details.latitude", { setValueAs: numberOrNull })} />
                <FieldError errors={[e?.latitude]} />
              </Field>
              <Field data-invalid={Boolean(e?.longitude)}>
                <FieldLabel htmlFor="longitude">Longitude</FieldLabel>
                <Input id="longitude" type="number" step="any" inputMode="decimal" aria-invalid={Boolean(e?.longitude)} {...register("details.longitude", { setValueAs: numberOrNull })} />
                <FieldError errors={[e?.longitude]} />
              </Field>
            </div>
          </details>
          <Controller
            control={control}
            name="details.timezone"
            render={({ field }) => (
              <Field>
                <FieldLabel htmlFor="timezone">Time zone</FieldLabel>
                <NativeSelect
                  id="timezone"
                  containerClassName="sm:w-72"
                  value={field.value}
                  onChange={(ev) => field.onChange(ev.currentTarget.value)}
                  onBlur={field.onBlur}
                >
                  {TIMEZONE_OPTIONS.map((t) => (
                    <option key={t.value} value={t.value}>{t.label}</option>
                  ))}
                </NativeSelect>
                <FieldDescription>Availability and bookings use the local time of the space.</FieldDescription>
              </Field>
            )}
          />
        </FieldGroup>
      </Section>

      <Section title="Capacity & use" description="Help groups judge whether the space fits their activity.">
        <FieldGroup className="gap-5">
          <Field data-invalid={Boolean(e?.capacity)} className="sm:max-w-48">
            <FieldLabel htmlFor="capacity">Maximum people</FieldLabel>
            <Input id="capacity" type="number" min={1} inputMode="numeric" aria-invalid={Boolean(e?.capacity)} {...register("details.capacity", { valueAsNumber: true })} />
            <FieldError errors={[e?.capacity]} />
          </Field>
          <ActivityGroups control={control} error={e?.suitablePurposes?.message} />
          <CheckboxGrid
            control={control}
            name="details.facilities"
            legend="Facilities"
            options={FACILITIES.map((f) => ({ value: f, label: FACILITY_LABELS[f] }))}
          />
          <Controller
            control={control}
            name="details.resources"
            render={({ field, fieldState }) => (
              <ResourcesInput value={field.value} onChange={field.onChange} error={fieldState.error?.message ?? e?.resources?.root?.message} />
            )}
          />
        </FieldGroup>
      </Section>

      <Section title="Pricing" description="Free and discounted spaces are highlighted for community groups.">
        <FieldGroup className="gap-4">
          <Controller
            control={control}
            name="details.pricingType"
            render={({ field }) => (
              <fieldset>
                <legend className="mb-2 text-sm font-medium">Pricing type</legend>
                <div className="grid gap-2 sm:grid-cols-3">
                  {PRICING_TYPES.map((t) => (
                    <label
                      key={t}
                      className="flex cursor-pointer items-start gap-3 rounded-md border border-foreground/15 bg-card p-3.5 transition-colors hover:border-foreground/30 has-checked:border-primary has-checked:bg-secondary"
                    >
                      <NativeRadio
                        name="pricingType"
                        value={t}
                        checked={field.value === t}
                        className="mt-0.5"
                        onBlur={field.onBlur}
                        onChange={() => {
                          field.onChange(t);
                          if (t === "free") {
                            setValue("details.priceAmount", null);
                            setValue("details.pricingUnit", null);
                          } else if (!form.getValues("details.pricingUnit")) {
                            setValue("details.pricingUnit", "hour");
                          }
                        }}
                      />
                      <span className="space-y-0.5">
                        <span className="block text-sm font-medium">{PRICING_TYPE_LABELS[t]}</span>
                        <span className="block text-xs text-muted-foreground">{PRICING_HINTS[t]}</span>
                      </span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}
          />
          {pricingType !== "free" && (
            <div className="grid gap-4 sm:grid-cols-2">
              <Field data-invalid={Boolean(e?.priceAmount)}>
                <FieldLabel htmlFor="priceAmount">Price (₹)</FieldLabel>
                <Input
                  id="priceAmount"
                  type="number"
                  min={1}
                  step="1"
                  inputMode="decimal"
                  aria-invalid={Boolean(e?.priceAmount)}
                  {...register("details.priceAmount", { setValueAs: numberOrNull })}
                />
                <FieldError errors={[e?.priceAmount]} />
              </Field>
              <Controller
                control={control}
                name="details.pricingUnit"
                render={({ field, fieldState }) => (
                  <Field data-invalid={fieldState.invalid}>
                    <FieldLabel htmlFor="pricingUnit">Charged</FieldLabel>
                    <NativeSelect
                      id="pricingUnit"
                      value={field.value ?? ""}
                      onChange={(ev) => field.onChange(ev.currentTarget.value || null)}
                      onBlur={field.onBlur}
                      aria-invalid={fieldState.invalid}
                    >
                      <option value="" disabled>
                        Choose
                      </option>
                      {PRICING_UNITS.map((u) => (
                        <option key={u} value={u}>{PRICING_UNIT_LABELS[u]}</option>
                      ))}
                    </NativeSelect>
                    <FieldError errors={[fieldState.error]} />
                  </Field>
                )}
              />
            </div>
          )}
        </FieldGroup>
      </Section>

      <Section
        title="Safety, privacy & women-focused features"
        description="Tell women's groups and NGOs what to expect. These are shown as “self-reported” until the platform verifies them."
        tone="women"
      >
        <FieldGroup className="gap-5">
          <div className="grid gap-3 sm:grid-cols-2">
            <SwitchRow
              control={control}
              name="women.womenOnly"
              label="Women-only space"
              hint="Only women may use it during bookings."
              onToggle={(v) => v && setValue("women.womenFriendly", true, { shouldDirty: true })}
            />
            <SwitchRow control={control} name="women.womenFriendly" label="Women-friendly" hint="Welcoming and comfortable for women." disabled={womenOnly} />
            <SwitchRow control={control} name="women.womenLedProvider" label="Women-led provider" hint="Run or managed by women." />
            <SwitchRow control={control} name="women.washroomAvailable" label="Separate / accessible washroom" />
            <SwitchRow control={control} name="women.childcareAvailable" label="Childcare support" />
            <SwitchRow control={control} name="women.menstrualHygieneAvailable" label="Menstrual hygiene products" />
          </div>
          {w?.womenFriendly && <FormAlert message={w.womenFriendly.message} />}
          <CheckboxGrid
            control={control}
            name="women.privacyFeatures"
            legend="Privacy"
            options={PRIVACY_FEATURES.map((p) => ({ value: p, label: PRIVACY_FEATURE_LABELS[p] }))}
          />
          <CheckboxGrid
            control={control}
            name="women.securityFeatures"
            legend="Security"
            options={SECURITY_FEATURES.map((s) => ({ value: s, label: SECURITY_FEATURE_LABELS[s] }))}
          />
        </FieldGroup>
      </Section>

      <Section title="House rules" description="Anything visitors must know or follow (optional).">
        <Field data-invalid={Boolean(e?.usageRules)}>
          <Textarea id="usageRules" rows={4} aria-label="House rules" placeholder="e.g. No loud music after 9 PM. Please leave the chairs stacked." {...register("details.usageRules")} />
          <FieldError errors={[e?.usageRules]} />
        </Field>
      </Section>

      <FormAlert message={serverError} />

      <div className="sticky bottom-0 z-10 -mx-4 mt-8 flex flex-col-reverse gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-lg sm:border">
        {mode === "create" ? (
          <>
            <Button type="button" variant="outline" disabled={pending} onClick={submit("draft")}>
              {pending && submitKind === "draft" ? <Loader2 className="animate-spin" /> : <Save />} Save as draft
            </Button>
            <Button type="submit" disabled={pending}>
              {pending && submitKind === "publish" ? <Loader2 className="animate-spin" /> : <Send />} Publish listing
            </Button>
          </>
        ) : (
          <Button type="submit" disabled={pending || !formState.isDirty}>
            {pending ? <Loader2 className="animate-spin" /> : <Save />} Save changes
          </Button>
        )}
      </div>
    </form>
  );
}

function Section({
  title,
  description,
  children,
  tone = "default",
}: {
  title: string;
  description?: string;
  children: React.ReactNode;
  tone?: "default" | "women";
}) {
  const id = `section-${title.toLowerCase().replace(/[^a-z]+/g, "-")}`;
  return (
    <section
      aria-labelledby={id}
      className="grid gap-5 border-t border-foreground/10 py-8 first:border-t-0 first:pt-2 lg:grid-cols-[15rem_minmax(0,1fr)] lg:gap-10"
    >
      <div className="space-y-1.5">
        {tone === "women" && <p className="eyebrow text-women-foreground">Women-focused</p>}
        <h2 id={id} className="text-xl leading-snug">
          {title}
        </h2>
        {description && <p className="text-sm text-muted-foreground">{description}</p>}
      </div>
      <div className={cn("min-w-0", tone === "women" && "rounded-lg border-l-2 border-women bg-women-soft/40 p-4 sm:p-5")}>{children}</div>
    </section>
  );
}

type ArrayPath = "details.suitablePurposes" | "details.facilities" | "women.privacyFeatures" | "women.securityFeatures";

/** One native checkbox per option (no duplicate hidden inputs). */
function CheckboxGrid({
  control,
  name,
  legend,
  options,
}: {
  control: Control<SpaceFormInput>;
  name: ArrayPath;
  legend: string;
  options: { value: string; label: string }[];
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const value = field.value as string[];
        return (
          <fieldset>
            <legend className="mb-2 text-sm font-medium">{legend}</legend>
            <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
              {options.map((o) => (
                <CheckOption
                  key={o.value}
                  name={name}
                  value={o.value}
                  label={o.label}
                  checked={value.includes(o.value)}
                  onBlur={field.onBlur}
                  onChange={(ev) =>
                    field.onChange(ev.currentTarget.checked ? [...value, o.value] : value.filter((x) => x !== o.value))
                  }
                />
              ))}
            </div>
          </fieldset>
        );
      }}
    />
  );
}

/** Suitable activities, grouped by the shared taxonomy (lib/taxonomy.ts). */
function ActivityGroups({ control, error }: { control: Control<SpaceFormInput>; error?: string }) {
  return (
    <Controller
      control={control}
      name="details.suitablePurposes"
      render={({ field }) => {
        const value = field.value as string[];
        const toggle = (purpose: string, on: boolean) =>
          field.onChange(on ? [...value, purpose] : value.filter((x) => x !== purpose));
        return (
          <fieldset aria-describedby={error ? "purposes-error" : "purposes-hint"} className="space-y-4">
            <legend className="text-sm font-medium">Suitable activities</legend>
            <p id="purposes-hint" className="-mt-2 text-xs text-muted-foreground">
              Tick every activity the space suits. Women-focused activities also appear in Spaces for NGOs Working with Women.
            </p>
            {ACTIVITY_GROUPS.map((group) => {
              const headingId = `activity-group-${group.id}`;
              return (
                <div
                  key={group.id}
                  role="group"
                  aria-labelledby={headingId}
                  className={cn("space-y-2", group.tone === "women" && "rounded-lg bg-women-soft/70 p-3 ring-1 ring-women/20")}
                >
                  <p
                    id={headingId}
                    className={cn(
                      "text-xs font-semibold tracking-wide uppercase",
                      group.tone === "women" ? "text-women-foreground" : "text-muted-foreground",
                    )}
                  >
                    {group.title}
                  </p>
                  <div className="grid gap-2 sm:grid-cols-2 xl:grid-cols-3">
                    {group.purposes.map((p) => (
                      <CheckOption
                        key={p}
                        tone={group.tone}
                        name="suitablePurposes"
                        value={p}
                        label={PURPOSE_LABELS[p]}
                        checked={value.includes(p)}
                        aria-invalid={error ? true : undefined}
                        onBlur={field.onBlur}
                        onChange={(ev) => toggle(p, ev.currentTarget.checked)}
                      />
                    ))}
                  </div>
                </div>
              );
            })}
            {error && (
              <p id="purposes-error" className="text-sm text-destructive">
                {error}
              </p>
            )}
          </fieldset>
        );
      }}
    />
  );
}

function SwitchRow({
  control,
  name,
  label,
  hint,
  disabled,
  onToggle,
}: {
  control: Control<SpaceFormInput>;
  name: FieldPath<SpaceFormInput> & `women.${string}`;
  label: string;
  hint?: string;
  disabled?: boolean;
  onToggle?: (value: boolean) => void;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => (
        <label
          className={cn(
            "flex cursor-pointer items-start justify-between gap-3 rounded-md border border-foreground/15 bg-card p-3.5 transition-colors hover:border-foreground/30",
            disabled && "cursor-not-allowed opacity-70",
          )}
        >
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">{label}</span>
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
          </span>
          <NativeSwitch
            name={name}
            checked={Boolean(field.value)}
            disabled={disabled}
            onBlur={field.onBlur}
            onChange={(ev) => {
              const v = ev.currentTarget.checked;
              field.onChange(v);
              onToggle?.(v);
            }}
          />
        </label>
      )}
    />
  );
}

function ResourcesInput({ value, onChange, error }: { value: string[]; onChange: (v: string[]) => void; error?: string }) {
  const [draft, setDraft] = useState("");
  function add() {
    const v = draft.trim().replace(/\s+/g, " ");
    if (!v) return;
    if (v.length > 80) {
      toast.error("Keep each resource under 80 characters.");
      return;
    }
    if (value.some((x) => x.toLowerCase() === v.toLowerCase())) {
      setDraft("");
      return;
    }
    if (value.length >= 30) {
      toast.error("You can add up to 30 resources.");
      return;
    }
    onChange([...value, v]);
    setDraft("");
  }
  return (
    <div className="space-y-2">
      <Label htmlFor="resource-input">Resources groups can request</Label>
      <div className="flex gap-2">
        <Input
          id="resource-input"
          value={draft}
          placeholder="e.g. Projector, 20 chairs, Whiteboard"
          onChange={(ev) => setDraft(ev.target.value)}
          onKeyDown={(ev) => {
            if (ev.key === "Enter" || ev.key === ",") {
              ev.preventDefault();
              add();
            }
          }}
        />
        <Button type="button" variant="outline" onClick={add}>
          <Plus /> Add
        </Button>
      </div>
      {value.length > 0 && (
        <ul className="flex flex-wrap gap-1.5" aria-label="Added resources">
          {value.map((r) => (
            <li key={r}>
              <Badge variant="secondary" className="h-7 gap-1 pr-1 pl-2.5">
                {r}
                <button
                  type="button"
                  onClick={() => onChange(value.filter((x) => x !== r))}
                  className="grid size-5 place-items-center rounded-full hover:bg-background"
                  aria-label={`Remove ${r}`}
                >
                  <X className="size-3" />
                </button>
              </Badge>
            </li>
          ))}
        </ul>
      )}
      {error && <p className="text-sm text-destructive">{error}</p>}
    </div>
  );
}
