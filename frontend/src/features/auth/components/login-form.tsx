"use client";

import { useState, useTransition } from "react";
import Link from "next/link";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Field, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { FormAlert } from "@/components/common/form-alert";
import { signIn } from "../actions";
import { loginSchema, type LoginInput } from "../schemas";
import { PasswordInput } from "./password-input";

export function LoginForm({ next }: { next?: string }) {
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<LoginInput>({
    resolver: zodResolver(loginSchema),
    defaultValues: { email: "", password: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      // On success the action redirects, so a result only comes back on failure.
      const result = await signIn(values, next);
      if (result && !result.ok) setError(result.error);
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(formState.errors.email)}>
          <FieldLabel htmlFor="email">Email</FieldLabel>
          <Input id="email" type="email" autoComplete="email" inputMode="email" aria-invalid={Boolean(formState.errors.email)} {...register("email")} />
          <FieldError errors={[formState.errors.email]} />
        </Field>
        <Field data-invalid={Boolean(formState.errors.password)}>
          <div className="flex items-center justify-between">
            <FieldLabel htmlFor="password">Password</FieldLabel>
            <Link href="/forgot-password" className="text-sm text-primary hover:underline">
              Forgot password?
            </Link>
          </div>
          <PasswordInput id="password" autoComplete="current-password" aria-invalid={Boolean(formState.errors.password)} {...register("password")} />
          <FieldError errors={[formState.errors.password]} />
        </Field>
      </FieldGroup>
      <FormAlert message={error} />
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Signing in…" : "Sign in"}
      </Button>
    </form>
  );
}
