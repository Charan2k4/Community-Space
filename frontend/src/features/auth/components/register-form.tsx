"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { Controller, useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, MailCheck } from "lucide-react";
import { Button } from "@/components/ui/button";
import { NativeCheckbox } from "@/components/ui/native-controls";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/common/form-alert";
import { signUp } from "../actions";
import { registerSchema, type RegisterInput, type SignupRole } from "../schemas";
import { PasswordInput } from "./password-input";

const SUBMIT_LABEL: Record<SignupRole, string> = {
  seeker: "Create account",
  owner: "Create provider account",
  organization_representative: "Create organisation account",
};

export function RegisterForm({ role, next }: { role: SignupRole; next?: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [sentTo, setSentTo] = useState<string | null>(null);

  const { register, control, handleSubmit, formState } = useForm<RegisterInput>({
    resolver: zodResolver(registerSchema),
    defaultValues: {
      fullName: "",
      email: "",
      phone: "",
      password: "",
      confirmPassword: "",
      signupRole: role,
      acceptTerms: false,
    },
  });
  const e = formState.errors;

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const result = await signUp({ ...values, signupRole: role }, next);
      if (!result) return; // redirected (email confirmation disabled)
      if (!result.ok) {
        setError(result.error);
        return;
      }
      setSentTo(values.email);
    });
  });

  if (sentTo) {
    return (
      <div className="space-y-4 rounded-lg border bg-card p-6 text-center">
        <div className="mx-auto grid size-12 place-items-center rounded-full bg-success-soft text-success">
          <MailCheck className="size-6" aria-hidden="true" />
        </div>
        <h2 className="text-subsection">Check your inbox</h2>
        <p className="text-sm text-muted-foreground">
          We sent a verification link to <strong className="text-foreground">{sentTo}</strong>. Open it to activate your
          account. If you don&apos;t see it, check your spam folder.
        </p>
        <Button asChild variant="outline" className="w-full">
          <Link href="/login">Back to sign in</Link>
        </Button>
      </div>
    );
  }

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(e.fullName)}>
          <FieldLabel htmlFor="fullName">Full name</FieldLabel>
          <Input id="fullName" autoComplete="name" aria-invalid={Boolean(e.fullName)} {...register("fullName")} />
          <FieldError errors={[e.fullName]} />
        </Field>
        <Field data-invalid={Boolean(e.email)}>
          <FieldLabel htmlFor="email">{role === "seeker" ? "Email" : "Work email"}</FieldLabel>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={Boolean(e.email)} {...register("email")} />
          <FieldError errors={[e.email]} />
        </Field>
        <Field data-invalid={Boolean(e.phone)}>
          <FieldLabel htmlFor="phone">Phone (optional)</FieldLabel>
          <Input id="phone" type="tel" autoComplete="tel" inputMode="tel" aria-invalid={Boolean(e.phone)} {...register("phone")} />
          <FieldDescription>Only shared with the other party once a booking is accepted.</FieldDescription>
          <FieldError errors={[e.phone]} />
        </Field>
        <div className="grid gap-4 sm:grid-cols-2">
          <Field data-invalid={Boolean(e.password)}>
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <PasswordInput id="password" autoComplete="new-password" aria-invalid={Boolean(e.password)} {...register("password")} />
            <FieldError errors={[e.password]} />
          </Field>
          <Field data-invalid={Boolean(e.confirmPassword)}>
            <FieldLabel htmlFor="confirmPassword">Confirm password</FieldLabel>
            <PasswordInput id="confirmPassword" autoComplete="new-password" aria-invalid={Boolean(e.confirmPassword)} {...register("confirmPassword")} />
            <FieldError errors={[e.confirmPassword]} />
          </Field>
        </div>
        <p className="-mt-2 text-xs text-muted-foreground">At least 8 characters, with a letter and a number.</p>
        <Controller
          control={control}
          name="acceptTerms"
          render={({ field, fieldState }) => (
            <Field orientation="horizontal" data-invalid={fieldState.invalid}>
              <NativeCheckbox
                id="acceptTerms"
                name="acceptTerms"
                className="mt-0.5"
                checked={field.value}
                onChange={(ev) => field.onChange(ev.currentTarget.checked)}
                onBlur={field.onBlur}
                aria-invalid={fieldState.invalid}
              />
              <div className="space-y-1">
                <FieldLabel htmlFor="acceptTerms" className="font-normal">
                  I&apos;ll use spaces respectfully and follow each provider&apos;s house rules.
                </FieldLabel>
                <FieldError errors={[fieldState.error]} />
              </div>
            </Field>
          )}
        />
      </FieldGroup>
      <FormAlert message={error} />
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Creating your account…" : SUBMIT_LABEL[role]}
      </Button>
    </form>
  );
}
