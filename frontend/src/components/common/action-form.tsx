"use client";

import { useRef, useState, useTransition } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { FormAlert } from "@/components/common/form-alert";
import type { ActionResult } from "@/lib/action-result";
import { cn } from "@/lib/utils";

export interface SubmitOption {
  label: React.ReactNode;
  /** Sent as the `intent` field, so one form can offer several decisions. */
  intent?: string;
  variant?: React.ComponentProps<typeof Button>["variant"];
}

/**
 * A native form whose Server Action takes FormData and returns an ActionResult.
 * Shows progress, the error next to the buttons, a toast on success, and then
 * refreshes the page or follows `redirectTo` / the action's own `href`.
 */
export function ActionForm({
  action,
  submits,
  redirectTo,
  resetOnSuccess = false,
  className,
  buttonsClassName,
  children,
  ...props
}: Omit<React.ComponentProps<"form">, "action" | "onSubmit"> & {
  action: (formData: FormData) => Promise<ActionResult<{ href?: string } | null>>;
  submits: SubmitOption[];
  redirectTo?: string;
  resetOnSuccess?: boolean;
  buttonsClassName?: string;
}) {
  const router = useRouter();
  const formRef = useRef<HTMLFormElement>(null);
  const [error, setError] = useState<string | null>(null);
  const [active, setActive] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();

  return (
    <form
      // Never GET: if someone submits before the page is interactive, the answers must not end up in the address.
      method="post"
      ref={formRef}
      className={cn("space-y-4", className)}
      onSubmit={(event) => {
        event.preventDefault();
        const submitter = (event.nativeEvent as SubmitEvent).submitter as HTMLButtonElement | null;
        const data = new FormData(event.currentTarget);
        if (submitter?.name) data.set(submitter.name, submitter.value);
        setActive(submitter?.value ?? "");
        setError(null);
        startTransition(async () => {
          const result = await action(data);
          if (!result.ok) {
            setError(result.error);
            return;
          }
          if (result.message) toast.success(result.message);
          if (resetOnSuccess) formRef.current?.reset();
          const href = result.data?.href ?? redirectTo;
          if (href) router.push(href);
          else router.refresh();
        });
      }}
      {...props}
    >
      {children}
      <FormAlert message={error} />
      <div className={cn("flex flex-wrap gap-2", buttonsClassName)}>
        {submits.map((s, i) => (
          <Button key={s.intent ?? i} type="submit" name="intent" value={s.intent ?? ""} variant={s.variant} disabled={pending}>
            {pending && active === (s.intent ?? "") && <Loader2 className="animate-spin" />}
            {s.label}
          </Button>
        ))}
      </div>
    </form>
  );
}
