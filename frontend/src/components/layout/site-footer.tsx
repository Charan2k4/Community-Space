import Link from "next/link";
import { Logo } from "./logo";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";

const columns = [
  {
    title: "Discover",
    links: [
      { href: "/explore", label: "Explore spaces" },
      { href: "/explore?collection=women", label: "Women-friendly spaces" },
      { href: "/explore?collection=affordable", label: "Free & low-cost spaces" },
      { href: "/explore?collection=women-ngo", label: "For NGOs working with women" },
    ],
  },
  {
    title: "Share",
    links: [
      { href: "/register?as=owner", label: "List your space" },
      { href: "/register?as=organization", label: "Register an organization" },
      { href: "/how-it-works", label: "How it works" },
    ],
  },
  {
    title: "Account",
    links: [
      { href: "/login", label: "Sign in" },
      { href: "/register", label: "Create an account" },
      { href: "/dashboard/requests", label: "My requests" },
    ],
  },
];

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t bg-secondary/50">
      <div className="container-page grid gap-10 py-12 md:grid-cols-[1.4fr_repeat(3,1fr)]">
        <div className="space-y-3">
          <Logo />
          <p className="max-w-xs text-sm text-muted-foreground">{APP_TAGLINE}</p>
        </div>
        {columns.map((col) => (
          <div key={col.title}>
            <h2 className="mb-3 font-sans text-sm font-semibold tracking-normal">{col.title}</h2>
            <ul className="space-y-2 text-sm text-muted-foreground">
              {col.links.map((l) => (
                <li key={l.href}>
                  <Link href={l.href} className="hover:text-foreground hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
      <div className="border-t">
        <div className="container-page flex flex-col gap-2 py-5 text-xs text-muted-foreground sm:flex-row sm:justify-between">
          <p>© {new Date().getFullYear()} {APP_NAME}. Built for communities, NGOs and grassroots groups.</p>
          <p>Women-focused labels are provided by space owners unless marked as verified.</p>
        </div>
      </div>
    </footer>
  );
}
