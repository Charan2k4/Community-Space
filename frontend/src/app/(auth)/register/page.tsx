import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Search, Warehouse } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegisterForm } from "@/features/auth/components/register-form";
import { SignedInNotice } from "@/features/auth/components/signed-in-notice";
import { safeNextPath, type SignupRole } from "@/features/auth/schemas";
import { getSessionUser } from "@/lib/auth";
import { ACTION_LABELS, defaultNextForSignupRole, PAGE_NAMES, ROUTES, withNext } from "@/lib/navigation";

export const metadata: Metadata = { title: ACTION_LABELS.createAccount };

const ROLES = {
  seeker: {
    role: "seeker",
    icon: Search,
    tab: "Find a Space",
    title: "Find a space for your community",
    text: "Search free and affordable halls, classrooms and meeting rooms, and send booking requests in minutes.",
  },
  owner: {
    role: "owner",
    icon: Warehouse,
    tab: PAGE_NAMES.listSpace,
    title: "Share a space you have",
    text: "List an unused hall, room or terrace, set when it's open, and approve the requests you're comfortable with. You can still book other spaces too.",
  },
  organization: {
    role: "organization_representative",
    icon: Building2,
    tab: "Organisation",
    title: "Register your organisation",
    text: "For NGOs, schools, colleges, women's groups and companies. After confirming your email you'll create the organisation's profile, then list its spaces and invite your team.",
  },
} as const satisfies Record<string, { role: SignupRole; icon: unknown; tab: string; title: string; text: string }>;
type RoleKey = keyof typeof ROLES;

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  // Signed-in visitors asking to list a space or register an organisation are
  // sent to those forms by the proxy; anyone else signed in sees their options.
  const user = await getSessionUser();
  if (user) return <SignedInNotice user={user} intent="register" />;

  const key: RoleKey = typeof sp.as === "string" && sp.as in ROLES ? (sp.as as RoleKey) : "seeker";
  const explicitNext = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const current = ROLES[key];
  // Where the confirmation link continues to: the page the visitor came from,
  // or the natural next step for the account type (listing form, organisation form).
  const next = explicitNext ?? defaultNextForSignupRole(current.role);
  const hrefFor = (k: RoleKey) => {
    const params = new URLSearchParams({ as: k });
    if (explicitNext) params.set("next", explicitNext);
    return `${ROUTES.register}?${params}`;
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Account type" className="grid grid-cols-3 gap-1 rounded-xl bg-secondary p-1">
        {(Object.keys(ROLES) as RoleKey[]).map((k) => {
          const { icon: Icon, tab } = ROLES[k];
          const active = k === key;
          return (
            <Link
              key={k}
              href={hrefFor(k)}
              replace
              scroll={false}
              aria-current={active ? "page" : undefined}
              className={cn(
                "flex flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors sm:flex-row sm:justify-center sm:gap-1.5 sm:text-sm",
                active ? "bg-card text-foreground shadow-sm" : "text-secondary-foreground/80 hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {tab}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2">
        <h1 className="text-4xl">{current.title}</h1>
        <p className="text-muted-foreground">{current.text}</p>
      </div>

      <RegisterForm key={key} role={current.role} next={next} />

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={withNext(ROUTES.login, next)} className="font-medium text-primary hover:underline">
          {ACTION_LABELS.signIn}
        </Link>
      </p>
      <p className="text-center text-xs text-muted-foreground">
        Administrator accounts can&apos;t be created here. They are granted separately by the platform team.
      </p>
    </div>
  );
}
