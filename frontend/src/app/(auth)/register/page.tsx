import type { Metadata } from "next";
import Link from "next/link";
import { Building2, Home, Search } from "lucide-react";
import { cn } from "@/lib/utils";
import { RegisterForm } from "@/features/auth/components/register-form";
import { safeNextPath, type SignupRole } from "@/features/auth/schemas";

export const metadata: Metadata = { title: "Create an account" };

const ROLES = {
  seeker: {
    role: "seeker",
    icon: Search,
    tab: "Find a space",
    title: "Find a space for your community",
    text: "Search free and affordable halls, classrooms and meeting rooms, and send booking requests in minutes.",
  },
  owner: {
    role: "owner",
    icon: Home,
    tab: "List a space",
    title: "Share a space you have",
    text: "List an unused hall, room or terrace, set when it's open, and approve the requests you're comfortable with. You can still book other spaces too.",
  },
  organization: {
    role: "organization_representative",
    icon: Building2,
    tab: "Organisation",
    title: "Register for your organisation",
    text: "For NGOs, schools, colleges, women's groups and companies. Create your organisation profile next, list its spaces and invite your team.",
  },
} as const satisfies Record<string, { role: SignupRole; icon: unknown; tab: string; title: string; text: string }>;
type RoleKey = keyof typeof ROLES;

export default async function RegisterPage({ searchParams }: { searchParams: Promise<Record<string, string | string[] | undefined>> }) {
  const sp = await searchParams;
  const key: RoleKey = typeof sp.as === "string" && sp.as in ROLES ? (sp.as as RoleKey) : "seeker";
  const next = typeof sp.next === "string" ? safeNextPath(sp.next) : undefined;
  const current = ROLES[key];
  const hrefFor = (k: RoleKey) => {
    const params = new URLSearchParams({ as: k });
    if (next) params.set("next", next);
    return `/register?${params}`;
  };

  return (
    <div className="space-y-6">
      <nav aria-label="Account type" className="grid grid-cols-3 gap-1 rounded-xl bg-muted p-1">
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
                active ? "bg-background text-foreground shadow-sm" : "text-muted-foreground hover:text-foreground",
              )}
            >
              <Icon className="size-4" aria-hidden="true" />
              {tab}
            </Link>
          );
        })}
      </nav>

      <div className="space-y-2">
        <h1 className="text-3xl font-semibold">{current.title}</h1>
        <p className="text-muted-foreground">{current.text}</p>
      </div>

      <RegisterForm key={key} role={current.role} next={next} />

      <p className="text-center text-sm text-muted-foreground">
        Already have an account?{" "}
        <Link href={next ? `/login?next=${encodeURIComponent(next)}` : "/login"} className="font-medium text-primary hover:underline">
          Sign in
        </Link>
      </p>
      <p className="text-center text-xs text-muted-foreground">
        Administrator accounts can&apos;t be created here. They are granted separately by the platform team.
      </p>
    </div>
  );
}
