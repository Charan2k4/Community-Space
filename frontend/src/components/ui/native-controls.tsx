import * as React from "react";
import { ChevronDown } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Native form controls styled with the design tokens (see .ui-checkbox,
 * .ui-radio and .ui-switch in styles/globals.css).
 *
 * Why native: a Radix Checkbox/Switch/RadioGroup placed inside a <form>
 * renders a <button role="checkbox"> plus a hidden "bubble" <input> for form
 * submission, so every option exists twice in the page. A native input is one
 * element with built-in keyboard, label and form behaviour.
 */

type Tone = "default" | "women";

export function NativeCheckbox({ className, tone = "default", ...props }: Omit<React.ComponentProps<"input">, "type"> & { tone?: Tone }) {
  return <input type="checkbox" data-tone={tone} className={cn("ui-checkbox", className)} {...props} />;
}

export function NativeRadio({ className, ...props }: Omit<React.ComponentProps<"input">, "type">) {
  return <input type="radio" className={cn("ui-radio", className)} {...props} />;
}

export function NativeSwitch({ className, ...props }: Omit<React.ComponentProps<"input">, "type" | "role">) {
  return <input type="checkbox" role="switch" className={cn("ui-switch", className)} {...props} />;
}

const OPTION_VARIANTS = {
  /** Compact selectable tile, for grids of options (facilities, activities). */
  chip: cn(
    "flex min-h-11 cursor-pointer items-center gap-2.5 rounded-md border border-foreground/15 bg-card px-3 py-2 text-sm transition-colors",
    "hover:border-foreground/30 has-checked:border-primary has-checked:bg-secondary has-checked:text-secondary-foreground",
    "has-disabled:cursor-not-allowed has-disabled:opacity-60",
  ),
  /** Plain row, for filter lists. */
  row: "flex min-h-9 cursor-pointer items-center gap-2.5 rounded-md px-1 py-1 text-sm hover:bg-muted/70 has-disabled:cursor-not-allowed has-disabled:opacity-60",
} as const;

const WOMEN_CHIP = "has-checked:border-women has-checked:bg-women-soft has-checked:text-women-foreground";

/**
 * A checkbox and its text inside one <label>: one control per option, and the
 * whole tile is the click target.
 */
export function CheckOption({
  label,
  description,
  variant = "chip",
  tone = "default",
  className,
  ...inputProps
}: Omit<React.ComponentProps<"input">, "type"> & {
  label: React.ReactNode;
  description?: React.ReactNode;
  variant?: keyof typeof OPTION_VARIANTS;
  tone?: Tone;
}) {
  return (
    <label className={cn(OPTION_VARIANTS[variant], variant === "chip" && tone === "women" && WOMEN_CHIP, className)}>
      <NativeCheckbox tone={tone} {...inputProps} />
      <span className="min-w-0 leading-snug">
        {label}
        {description && <span className="mt-0.5 block text-xs text-muted-foreground">{description}</span>}
      </span>
    </label>
  );
}

/** A switch with its label and description in one <label>. */
export function SwitchOption({
  label,
  description,
  className,
  ...inputProps
}: Omit<React.ComponentProps<"input">, "type" | "role"> & { label: React.ReactNode; description?: React.ReactNode }) {
  return (
    <label className={cn("flex cursor-pointer items-start justify-between gap-4 py-3", className)}>
      <span className="min-w-0">
        <span className="block text-sm font-medium">{label}</span>
        {description && <span className="mt-0.5 block text-sm text-muted-foreground">{description}</span>}
      </span>
      <NativeSwitch className="mt-0.5" {...inputProps} />
    </label>
  );
}

/**
 * Native <select> styled like <Input>. Used inside forms instead of the Radix
 * Select, which adds a hidden duplicate <select> for form submission; the
 * native control also gives phones their own picker.
 */
export function NativeSelect({
  className,
  containerClassName,
  children,
  ...props
}: React.ComponentProps<"select"> & { containerClassName?: string }) {
  return (
    <span className={cn("relative block", containerClassName)}>
      <select
        className={cn(
          "h-10 w-full min-w-0 appearance-none rounded-lg border border-input bg-card pr-9 pl-3 text-base transition-colors outline-none md:text-sm",
          "focus-visible:border-ring focus-visible:ring-3 focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50",
          "aria-invalid:border-destructive aria-invalid:ring-3 aria-invalid:ring-destructive/20",
          className,
        )}
        {...props}
      >
        {children}
      </select>
      <ChevronDown className="pointer-events-none absolute top-1/2 right-3 size-4 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
    </span>
  );
}
