import Link from "next/link";
import { ArrowRight, Building2, LayoutDashboard, LogOut, Warehouse } from "lucide-react";
import { Button } from "@/components/ui/button";
import { RoleBadges } from "@/components/common/role-badges";
import type { SessionUser } from "@/lib/auth";
import { ACTION_LABELS, PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { signOut } from "../actions";

/**
 * Shown on /login and /register to someone who is already signed in, instead of
 * silently redirecting them. Lists what they can do with their current account
 * (one account can hold several roles) and offers a real sign-out for anyone who
 * wants a different account.
 */
export function SignedInNotice({ user, intent }: { user: SessionUser; intent: "login" | "register" }) {
  return (
    <div className="space-y-6">
      <div className="space-y-2">
        <h1 className="text-3xl">You&apos;re already signed in</h1>
        <p className="text-muted-foreground">
          Signed in as <strong className="font-medium text-foreground">{user.fullName || user.email}</strong>
          {user.fullName ? <> ({user.email})</> : null}.
          {intent === "register" && " You don't need another account to list a space or register an organisation."}
        </p>
        <RoleBadges roles={user.roles} className="pt-1" />
      </div>

      <ul className="divide-y rounded-xl border bg-card">
        {[
          { href: ROUTES.dashboard, label: `Go to your ${PAGE_NAMES.dashboard.toLowerCase()}`, icon: LayoutDashboard },
          { href: ROUTES.newSpace, label: PAGE_NAMES.listSpace, icon: Warehouse },
          { href: ROUTES.newOrganisation, label: PAGE_NAMES.registerOrganisation, icon: Building2 },
        ].map(({ href, label, icon: Icon }) => (
          <li key={href}>
            <Link href={href} className="flex items-center gap-3 px-4 py-3.5 text-sm font-medium transition-colors hover:bg-muted/60">
              <Icon className="size-4.5 text-primary" aria-hidden="true" />
              <span className="flex-1">{label}</span>
              <ArrowRight className="size-4 text-muted-foreground" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>

      <form action={signOut} className="space-y-2">
        <Button type="submit" variant="outline" className="w-full">
          <LogOut /> {ACTION_LABELS.signOut}
        </Button>
        <p className="text-center text-xs text-muted-foreground">
          Sign out first if you want to {intent === "register" ? "create a separate account" : "use a different account"}.
        </p>
      </form>
    </div>
  );
}
