import Link from "next/link";
import { LogOut } from "lucide-react";
import { signOut } from "@/features/auth/actions";
import { EXPLORE_PRESETS, presetHref } from "@/features/discovery/presets";
import { getSessionUser } from "@/lib/auth";
import { APP_NAME, APP_TAGLINE } from "@/lib/constants";
import {
  ACTION_LABELS,
  PAGE_NAMES,
  ROUTES,
  listSpaceHref,
  myRequestsHref,
  registerOrganisationHref,
} from "@/lib/navigation";
import { Logo } from "./logo";

interface FooterLink {
  href: string;
  label: string;
}

export async function SiteFooter() {
  const user = await getSessionUser();
  const signedIn = Boolean(user);

  // Each link has its own destination (see lib/navigation for the routing rules).
  const columns: { title: string; links: FooterLink[] }[] = [
    {
      title: "Discover",
      links: [
        { href: ROUTES.explore, label: PAGE_NAMES.explore },
        { href: presetHref(EXPLORE_PRESETS["women-friendly"]), label: PAGE_NAMES.womenFriendly },
        { href: presetHref(EXPLORE_PRESETS["women-only"]), label: PAGE_NAMES.womenOnly },
        { href: presetHref(EXPLORE_PRESETS.affordable), label: EXPLORE_PRESETS.affordable.title },
        { href: presetHref(EXPLORE_PRESETS["women-programmes"]), label: EXPLORE_PRESETS["women-programmes"].title },
      ],
    },
    {
      title: "Share",
      links: [
        { href: listSpaceHref(signedIn), label: PAGE_NAMES.listSpace },
        { href: registerOrganisationHref(signedIn), label: PAGE_NAMES.registerOrganisation },
        { href: ROUTES.howItWorks, label: PAGE_NAMES.howItWorks },
      ],
    },
    {
      title: "Account",
      links: signedIn
        ? [
            { href: ROUTES.dashboard, label: PAGE_NAMES.dashboard },
            { href: ROUTES.myRequests, label: PAGE_NAMES.myRequests },
            { href: ROUTES.profile, label: PAGE_NAMES.profile },
          ]
        : [
            { href: ROUTES.login, label: ACTION_LABELS.signIn },
            { href: ROUTES.register, label: ACTION_LABELS.createAccount },
            { href: myRequestsHref(false), label: PAGE_NAMES.myRequests },
          ],
    },
  ];

  return (
    <footer className="mt-auto bg-forest text-forest-foreground">
      <div className="container-page grid grid-cols-2 gap-x-6 gap-y-8 py-8 md:grid-cols-[1.4fr_repeat(3,1fr)] md:py-10">
        <div className="col-span-2 space-y-3 md:col-span-1">
          <Logo tone="inverse" />
          <p className="max-w-xs text-sm leading-relaxed text-forest-foreground/80">{APP_TAGLINE}</p>
        </div>
        {columns.map((col) => (
          <nav key={col.title} aria-label={`Footer: ${col.title}`}>
            <h2 className="eyebrow mb-3 text-forest-foreground/70">{col.title}</h2>
            <ul className="space-y-1.5 text-sm">
              {col.links.map((l) => (
                <li key={l.label}>
                  <Link href={l.href} className="text-forest-foreground/90 underline-offset-4 hover:text-forest-foreground hover:underline">
                    {l.label}
                  </Link>
                </li>
              ))}
              {col.title === "Account" && signedIn && (
                <li>
                  {/* Works without JavaScript: a plain form post to the signOut Server Action. */}
                  <form action={signOut}>
                    <button
                      type="submit"
                      className="inline-flex items-center gap-1.5 text-forest-foreground/90 underline-offset-4 hover:text-forest-foreground hover:underline"
                    >
                      <LogOut className="size-3.5" aria-hidden="true" /> {ACTION_LABELS.signOut}
                    </button>
                  </form>
                </li>
              )}
            </ul>
          </nav>
        ))}
      </div>
      <div className="border-t border-forest-foreground/15">
        <div className="container-page flex flex-col gap-2 py-4 text-xs text-forest-foreground/75 sm:flex-row sm:justify-between">
          <p>
            © {new Date().getFullYear()} {APP_NAME}. Built for communities, NGOs and grassroots groups.
          </p>
          <p className="flex flex-wrap gap-x-4 gap-y-1">
            <span>Women-focused labels are declared by space providers unless marked Platform Verified.</span>
            <Link href="/credits" className="underline underline-offset-4 hover:text-forest-foreground">
              Photo credits
            </Link>
          </p>
        </div>
      </div>
    </footer>
  );
}
