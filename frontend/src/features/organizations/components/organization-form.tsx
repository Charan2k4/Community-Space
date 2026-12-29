"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { NativeSelect } from "@/components/ui/native-controls";
import { Textarea } from "@/components/ui/textarea";
import { FormAlert } from "@/components/common/form-alert";
import { ORGANIZATION_TYPE_LABELS } from "@/lib/constants";
import { createOrganization, updateOrganization } from "../actions";
import { ORGANIZATION_TYPES, organizationSchema, type OrganizationInput } from "../schemas";

export function OrganizationForm({ mode, organizationId, defaults }: { mode: "create" | "edit"; organizationId?: string; defaults: OrganizationInput }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, control, handleSubmit, formState, reset } = useForm<OrganizationInput>({
    resolver: zodResolver(organizationSchema),
    defaultValues: defaults,
  });
  const e = formState.errors;

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      if (mode === "create") {
        const r = await createOrganization(values);
        if (!r.ok) return setError(r.error);
        toast.success(r.message);
        router.push(`/dashboard/organizations/${r.data.id}`);
      } else {
        const r = await updateOrganization(organizationId!, values);
        if (!r.ok) return setError(r.error);
        toast.success(r.message);
        reset(values);
        router.push(`/dashboard/organizations/${organizationId}`);
        router.refresh();
      }
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(e.organizationName)}>
          <FieldLabel htmlFor="organizationName">Organisation name</FieldLabel>
          <Input id="organizationName" autoComplete="organization" aria-invalid={Boolean(e.organizationName)} {...register("organizationName")} />
          <FieldError errors={[e.organizationName]} />
        </Field>
        <Controller
          control={control}
          name="organizationType"
          render={({ field, fieldState }) => (
            <Field data-invalid={fieldState.invalid}>
              <FieldLabel htmlFor="organizationType">Type</FieldLabel>
              <NativeSelect
                id="organizationType"
                containerClassName="sm:w-72"
                value={field.value}
                onChange={(ev) => field.onChange(ev.currentTarget.value)}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid}
              >
                {ORGANIZATION_TYPES.map((t) => (
                  <option key={t} value={t}>{ORGANIZATION_TYPE_LABELS[t]}</option>
                ))}
              </NativeSelect>
              <FieldError errors={[fieldState.error]} />
            </Field>
          )}
        />
        <Field data-invalid={Boolean(e.description)}>
          <FieldLabel htmlFor="description">About the organisation</FieldLabel>
          <Textarea id="description" rows={4} placeholder="Your mission, who you work with, and the kind of activities you run." aria-invalid={Boolean(e.description)} {...register("description")} />
          <FieldError errors={[e.description]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(e.email)}>
            <FieldLabel htmlFor="email">Contact email</FieldLabel>
            <Input id="email" type="email" aria-invalid={Boolean(e.email)} {...register("email")} />
            <FieldError errors={[e.email]} />
          </Field>
          <Field data-invalid={Boolean(e.phone)}>
            <FieldLabel htmlFor="phone">Contact phone</FieldLabel>
            <Input id="phone" type="tel" aria-invalid={Boolean(e.phone)} {...register("phone")} />
            <FieldError errors={[e.phone]} />
          </Field>
          <Field data-invalid={Boolean(e.location)}>
            <FieldLabel htmlFor="location">Location</FieldLabel>
            <Input id="location" placeholder="e.g. Pune, Maharashtra" aria-invalid={Boolean(e.location)} {...register("location")} />
            <FieldError errors={[e.location]} />
          </Field>
          <Field data-invalid={Boolean(e.website)}>
            <FieldLabel htmlFor="website">Website</FieldLabel>
            <Input id="website" type="url" placeholder="https://" aria-invalid={Boolean(e.website)} {...register("website")} />
            <FieldError errors={[e.website]} />
          </Field>
        </div>
        <FieldDescription>
          These details appear on your public organisation page once one of its spaces is published. You can ask the platform team to verify the organisation from its page afterwards.
        </FieldDescription>
      </FieldGroup>
      <FormAlert message={error} />
      <div className="flex gap-2">
        <Button type="submit" disabled={pending || (mode === "edit" && !formState.isDirty)}>
          {pending && <Loader2 className="animate-spin" />} {mode === "create" ? "Create organisation" : "Save changes"}
        </Button>
        <Button type="button" variant="ghost" onClick={() => router.back()} disabled={pending}>
          Cancel
        </Button>
      </div>
    </form>
  );
}
