import Link from "next/link";
import { HeartHandshake, KeyRound, ShieldCheck } from "lucide-react";
import { Logo } from "@/components/layout/logo";
import { APP_TAGLINE } from "@/lib/constants";

const POINTS = [
  { icon: HeartHandshake, text: "Free, discounted and low-cost spaces for community work." },
  { icon: ShieldCheck, text: "Women-friendly filters: washrooms, childcare, privacy and security." },
  { icon: KeyRound, text: "Providers approve every request. No double bookings." },
];

export default function AuthLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="grid min-h-dvh lg:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
      <aside className="relative hidden overflow-hidden bg-primary text-primary-foreground lg:flex lg:flex-col lg:justify-between lg:p-12">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-24 -right-24 size-96 rounded-full bg-marigold/25 blur-3xl"
        />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -bottom-32 -left-16 size-96 rounded-full bg-women/25 blur-3xl"
        />
        <Logo className="relative [&_span]:text-primary-foreground [&>span:first-child]:bg-primary-foreground [&>span:first-child]:text-primary" />
        <div className="relative space-y-8">
          <p className="max-w-md font-heading text-4xl leading-tight font-semibold text-balance">{APP_TAGLINE}</p>
          <ul className="space-y-4">
            {POINTS.map(({ icon: Icon, text }) => (
              <li key={text} className="flex max-w-md items-start gap-3 text-primary-foreground/90">
                <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-primary-foreground/15">
                  <Icon className="size-4" aria-hidden="true" />
                </span>
                <span className="pt-1 text-sm leading-relaxed">{text}</span>
              </li>
            ))}
          </ul>
        </div>
        <p className="relative text-xs text-primary-foreground/70">
          Built for NGOs, women&apos;s groups, students and neighbourhood initiatives.
        </p>
      </aside>

      <div className="flex flex-col">
        <header className="flex h-16 items-center justify-between px-5 sm:px-8">
          <Logo className="lg:invisible" />
          <Link href="/explore" className="text-sm text-muted-foreground hover:text-foreground">
            Browse spaces
          </Link>
        </header>
        <main id="main" className="flex flex-1 items-start justify-center px-5 pt-4 pb-12 sm:items-center sm:px-8">
          <div className="w-full max-w-md">{children}</div>
        </main>
      </div>
    </div>
  );
}
