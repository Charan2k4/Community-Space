import Link from "next/link";
import { ArrowRight, Building2, Check, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { ActivateRoleButton } from "@/features/profile/components/activate-role-button";
import { ROLE_LABELS } from "@/lib/constants";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

/**
 * Shown on List a Space to a signed-in account that cannot list yet:
 *  - "no-role": neither space owner nor organisation representative;
 *  - "needs-organisation": an organisation representative with no organisation
 *    they can manage (and no personal listing role).
 * Both paths continue to the listing form without creating another account.
 */
export function ListSpaceOnboarding({ reason }: { reason: "no-role" | "needs-organisation" }) {
  const personal = (
    <section aria-labelledby="personal-heading" className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="grid size-11 place-items-center rounded-lg bg-secondary text-secondary-foreground">
        <Warehouse className="size-5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 id="personal-heading" className="font-sans text-lg font-semibold">
          List a space you own or manage
        </h2>
        <p className="text-sm text-muted-foreground">
          Turn on the <strong className="font-medium text-foreground">{ROLE_LABELS.owner}</strong> role for this account, then fill in
          the listing form.
        </p>
      </div>
      <ul className="space-y-1.5 text-sm">
        {["You keep everything you can do now", "Publish when you're ready; drafts stay private", "You approve every booking request"].map((t) => (
          <li key={t} className="flex items-start gap-2">
            <Check className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" /> {t}
          </li>
        ))}
      </ul>
      <div className="mt-auto pt-2">
        <ActivateRoleButton role="owner" pendingLabel="Turning on Space Owner…">
          Turn on Space Owner and continue <ArrowRight aria-hidden="true" />
        </ActivateRoleButton>
      </div>
    </section>
  );

  const organisation = (
    <section aria-labelledby="org-heading" className="flex flex-col gap-4 rounded-xl border bg-card p-6">
      <div className="grid size-11 place-items-center rounded-lg bg-secondary text-secondary-foreground">
        <Building2 className="size-5" aria-hidden="true" />
      </div>
      <div className="space-y-1.5">
        <h2 id="org-heading" className="font-sans text-lg font-semibold">
          {reason === "needs-organisation" ? "Create your organisation first" : "List for an organisation"}
        </h2>
        <p className="text-sm text-muted-foreground">
          NGOs, schools, colleges and societies list spaces under the organisation&apos;s name, and invite their team to help manage
          bookings.
        </p>
      </div>
      <div className="mt-auto pt-2">
        <Button asChild size="lg" variant={reason === "needs-organisation" ? "default" : "outline"}>
          <Link href={ROUTES.newOrganisation}>
            {PAGE_NAMES.registerOrganisation} <ArrowRight aria-hidden="true" />
          </Link>
        </Button>
      </div>
    </section>
  );

  return (
    <div className="space-y-8">
      <div className="max-w-2xl space-y-2">
        <p className="eyebrow text-primary">{PAGE_NAMES.listSpace}</p>
        <h1 className="text-3xl sm:text-4xl">
          {reason === "needs-organisation" ? "Where should this space be listed?" : "One step before you list a space"}
        </h1>
        <p className="text-muted-foreground">
          {reason === "needs-organisation"
            ? "As an organisation representative, you list spaces under an organisation you manage. You can also list a space personally."
            : "Choose how you want to share your space. Both options use the account you're signed in with."}
        </p>
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        {reason === "needs-organisation" ? (
          <>
            {organisation}
            {personal}
          </>
        ) : (
          <>
            {personal}
            {organisation}
          </>
        )}
      </div>
    </div>
  );
}
