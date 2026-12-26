"use client";

import { useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Field, FieldDescription, FieldError, FieldGroup, FieldLabel } from "@/components/ui/field";
import { FormAlert } from "@/components/common/form-alert";
import { updatePassword } from "../actions";
import { updatePasswordSchema, type UpdatePasswordInput } from "../schemas";
import { PasswordInput } from "./password-input";

export function UpdatePasswordForm() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const { register, handleSubmit, formState } = useForm<UpdatePasswordInput>({
    resolver: zodResolver(updatePasswordSchema),
    defaultValues: { password: "", confirmPassword: "" },
  });

  const onSubmit = handleSubmit((values) => {
    setError(null);
    startTransition(async () => {
      const r = await updatePassword(values);
      if (!r.ok) {
        setError(r.error);
        return;
      }
      toast.success(r.message);
      router.replace("/dashboard");
    });
  });

  return (
    <form method="post" onSubmit={onSubmit} noValidate className="space-y-5">
      <FieldGroup className="gap-4">
        <Field data-invalid={Boolean(formState.errors.password)}>
          <FieldLabel htmlFor="password">New password</FieldLabel>
          <PasswordInput id="password" autoComplete="new-password" aria-invalid={Boolean(formState.errors.password)} {...register("password")} />
          <FieldDescription>At least 8 characters, with a letter and a number.</FieldDescription>
          <FieldError errors={[formState.errors.password]} />
        </Field>
        <Field data-invalid={Boolean(formState.errors.confirmPassword)}>
          <FieldLabel htmlFor="confirmPassword">Confirm new password</FieldLabel>
          <PasswordInput id="confirmPassword" autoComplete="new-password" aria-invalid={Boolean(formState.errors.confirmPassword)} {...register("confirmPassword")} />
          <FieldError errors={[formState.errors.confirmPassword]} />
        </Field>
      </FieldGroup>
      <FormAlert message={error} />
      <Button type="submit" size="lg" className="h-11 w-full" disabled={pending}>
        {pending && <Loader2 className="animate-spin" />}
        {pending ? "Saving…" : "Update password"}
      </Button>
    </form>
  );
}
