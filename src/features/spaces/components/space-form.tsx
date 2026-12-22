"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm, useWatch, type Control, type FieldPath } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Plus, Save, Send, X } from "lucide-react";
import { toast } from "sonner";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Checkbox } from "@/components/ui/checkbox";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Switch } from "@/components/ui/switch";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/shared/form-alert";
import { cn } from "@/lib/utils";
import {
  CATEGORY_LABELS,
  FACILITY_LABELS,
  PRICING_TYPE_LABELS,
  PRICING_UNIT_LABELS,
  PRIVACY_FEATURE_LABELS,
  PURPOSE_LABELS,
  SECURITY_FEATURE_LABELS,
  TIMEZONE_OPTIONS,
  WOMEN_FOCUSED_PURPOSES,
} from "@/lib/constants";
import { createSpace, updateSpace } from "../actions";
import {
  CATEGORIES,
  FACILITIES,
  PRICING_TYPES,
  PRICING_UNITS,
  PRIVACY_FEATURES,
  PURPOSES,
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
    <form onSubmit={submit(mode === "create" ? "publish" : "save")} noValidate className="space-y-6">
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
                <FieldLabel htmlFor="category">Category</FieldLabel>
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="category" className="h-10 w-full sm:w-72" aria-invalid={fieldState.invalid}>
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {CATEGORIES.map((c) => (
                      <SelectItem key={c} value={c}>{CATEGORY_LABELS[c]}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
                  <Select value={field.value ?? "personal"} onValueChange={(v) => field.onChange(v === "personal" ? null : v)}>
                    <SelectTrigger id="organizationId" className="h-10 w-full sm:w-72">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {canListPersonally && <SelectItem value="personal">Me (personal listing)</SelectItem>}
                      {organizations.map((o) => (
                        <SelectItem key={o.id} value={o.id}>{o.name}</SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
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
                <Select value={field.value} onValueChange={field.onChange}>
                  <SelectTrigger id="timezone" className="h-10 w-full sm:w-72">
                    <SelectValue />
                  </SelectTrigger>
                  <SelectContent>
                    {TIMEZONE_OPTIONS.map((t) => (
                      <SelectItem key={t.value} value={t.value}>{t.label}</SelectItem>
                    ))}
                  </SelectContent>
                </Select>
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
          <ChipGroup
            control={control}
            name="details.suitablePurposes"
            legend="Suitable activities"
            options={PURPOSES.map((p) => ({ value: p, label: PURPOSE_LABELS[p], highlight: WOMEN_FOCUSED_PURPOSES.includes(p) }))}
            error={e?.suitablePurposes?.message}
            hint="Highlighted activities appear in the “Spaces for NGOs working with women” collection."
          />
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
              <RadioGroup
                value={field.value}
                onValueChange={(v) => {
                  field.onChange(v);
                  if (v === "free") {
                    setValue("details.priceAmount", null);
                    setValue("details.pricingUnit", null);
                  } else if (!form.getValues("details.pricingUnit")) {
                    setValue("details.pricingUnit", "hour");
                  }
                }}
                className="grid gap-2 sm:grid-cols-3"
                aria-label="Pricing type"
              >
                {PRICING_TYPES.map((t) => (
                  <Label
                    key={t}
                    htmlFor={`pricing-${t}`}
                    className={cn(
                      "flex cursor-pointer items-start gap-3 rounded-xl border p-3.5 font-normal transition-colors",
                      field.value === t ? "border-primary bg-accent/50" : "hover:bg-muted/60",
                    )}
                  >
                    <RadioGroupItem id={`pricing-${t}`} value={t} className="mt-0.5" />
                    <span className="space-y-0.5">
                      <span className="block font-medium">{PRICING_TYPE_LABELS[t]}</span>
                      <span className="block text-xs text-muted-foreground">{PRICING_HINTS[t]}</span>
                    </span>
                  </Label>
                ))}
              </RadioGroup>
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
                    <Select value={field.value ?? ""} onValueChange={field.onChange}>
                      <SelectTrigger id="pricingUnit" className="h-10 w-full" aria-invalid={fieldState.invalid}>
                        <SelectValue placeholder="Choose" />
                      </SelectTrigger>
                      <SelectContent>
                        {PRICING_UNITS.map((u) => (
                          <SelectItem key={u} value={u}>{PRICING_UNIT_LABELS[u]}</SelectItem>
                        ))}
                      </SelectContent>
                    </Select>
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
        className="border-women/30"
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

      <div className="sticky bottom-0 z-10 -mx-4 flex flex-col-reverse gap-2 border-t bg-background/95 px-4 py-3 backdrop-blur sm:mx-0 sm:flex-row sm:justify-end sm:rounded-xl sm:border">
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

function Section({ title, description, children, className }: { title: string; description?: string; children: React.ReactNode; className?: string }) {
  return (
    <Card className={className}>
      <CardHeader>
        <CardTitle className="font-sans text-base">{title}</CardTitle>
        {description && <CardDescription>{description}</CardDescription>}
      </CardHeader>
      <CardContent>{children}</CardContent>
    </Card>
  );
}

type ArrayPath = "details.suitablePurposes" | "details.facilities" | "women.privacyFeatures" | "women.securityFeatures";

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
            <div className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {options.map((o) => {
                const id = `${name}-${o.value}`;
                return (
                  <div key={o.value} className="flex items-center gap-2">
                    <Checkbox
                      id={id}
                      checked={value.includes(o.value)}
                      onCheckedChange={(c) => field.onChange(c ? [...value, o.value] : value.filter((x) => x !== o.value))}
                    />
                    <Label htmlFor={id} className="font-normal">{o.label}</Label>
                  </div>
                );
              })}
            </div>
          </fieldset>
        );
      }}
    />
  );
}

function ChipGroup({
  control,
  name,
  legend,
  options,
  error,
  hint,
}: {
  control: Control<SpaceFormInput>;
  name: ArrayPath;
  legend: string;
  options: { value: string; label: string; highlight?: boolean }[];
  error?: string;
  hint?: string;
}) {
  return (
    <Controller
      control={control}
      name={name}
      render={({ field }) => {
        const value = field.value as string[];
        return (
          <fieldset aria-invalid={Boolean(error)} aria-describedby={error ? `${name}-error` : undefined}>
            <legend className="mb-2 text-sm font-medium">{legend}</legend>
            <div className="flex flex-wrap gap-2">
              {options.map((o) => {
                const on = value.includes(o.value);
                return (
                  <button
                    key={o.value}
                    type="button"
                    aria-pressed={on}
                    onClick={() => field.onChange(on ? value.filter((x) => x !== o.value) : [...value, o.value])}
                    className={cn(
                      "h-8 rounded-full border px-3 text-sm transition-colors focus-visible:ring-3 focus-visible:ring-ring/50 focus-visible:outline-none",
                      on
                        ? o.highlight
                          ? "border-women bg-women text-women-foreground"
                          : "border-primary bg-primary text-primary-foreground"
                        : o.highlight
                          ? "border-women/40 bg-women-soft/50 hover:bg-women-soft"
                          : "bg-card hover:bg-muted",
                    )}
                  >
                    {o.label}
                  </button>
                );
              })}
            </div>
            {hint && <p className="mt-2 text-xs text-muted-foreground">{hint}</p>}
            {error && (
              <p id={`${name}-error`} className="mt-1.5 text-sm text-destructive">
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
          htmlFor={name}
          className={cn(
            "flex cursor-pointer items-start justify-between gap-3 rounded-xl border p-3.5 transition-colors hover:bg-muted/50",
            disabled && "cursor-not-allowed opacity-70",
          )}
        >
          <span className="space-y-0.5">
            <span className="block text-sm font-medium">{label}</span>
            {hint && <span className="block text-xs text-muted-foreground">{hint}</span>}
          </span>
          <Switch
            id={name}
            checked={Boolean(field.value)}
            disabled={disabled}
            onCheckedChange={(v) => {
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
