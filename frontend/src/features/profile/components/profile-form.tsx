"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/common/form-alert";
import { updateProfile } from "../actions";
import { profileSchema, type ProfileInput } from "../schemas";

export function ProfileForm({ defaults, email }: { defaults: ProfileInput; email: string }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState, reset } = useForm<ProfileInput>({
    resolver: zodResolver(profileSchema),
    defaultValues: defaults,
  });
  const e = formState.errors;

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const r = await updateProfile(values);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message ?? "Profile saved.");
      reset(values);
      router.refresh();
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Field>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" value={email} disabled readOnly />
          <FieldDescription>Your sign-in email can&apos;t be changed here.</FieldDescription>
        </Field>
        <Field data-invalid={Boolean(e.fullName)}>
          <FieldLabel htmlFor="fullName">Full name</FieldLabel>
          <Input id="fullName" autoComplete="name" aria-invalid={Boolean(e.fullName)} {...register("fullName")} />
          <FieldError errors={[e.fullName]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(e.phone)}>
            <FieldLabel htmlFor="phone">Phone</FieldLabel>
            <Input id="phone" type="tel" autoComplete="tel" aria-invalid={Boolean(e.phone)} {...register("phone")} />
            <FieldError errors={[e.phone]} />
          </Field>
          <Field data-invalid={Boolean(e.generalLocation)}>
            <FieldLabel htmlFor="generalLocation">Area / city</FieldLabel>
            <Input id="generalLocation" placeholder="e.g. Andheri East, Mumbai" aria-invalid={Boolean(e.generalLocation)} {...register("generalLocation")} />
            <FieldError errors={[e.generalLocation]} />
          </Field>
        </div>
        <p className="text-xs text-muted-foreground">
          Your phone and email are only shown to the other party of a booking request, never publicly.
        </p>
      </FieldGroup>
      <FormAlert message={error} />
      <Button type="submit" disabled={pending || !formState.isDirty}>
        {pending && <Loader2 className="animate-spin" />} Save changes
      </Button>
    </form>
  );
}
