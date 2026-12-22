import Link from "next/link";
import { getSessionUser, hasRole } from "@/lib/auth";
import { getPendingDecisionCount } from "@/features/bookings/queries";
import { Button } from "@/components/ui/button";
import { Logo } from "./logo";
import { MainNav, MobileNav, type NavItem } from "./main-nav";
import { UserMenu } from "./user-menu";

export async function SiteHeader() {
  const user = await getSessionUser();
  const isProvider = hasRole(user, "owner") || hasRole(user, "organization_representative");
  const pendingDecisions = user && isProvider ? await getPendingDecisionCount(user.id) : 0;

  const items: NavItem[] = [
    { href: "/", label: "Home" },
    { href: "/explore", label: "Explore Spaces" },
    { href: "/how-it-works", label: "How It Works" },
    { href: user ? "/dashboard/requests" : "/login?next=/dashboard/requests", label: "My Requests" },
    { href: user ? "/dashboard/spaces/new" : "/register?as=owner", label: "List a Space" },
  ];

  return (
    <header className="sticky top-0 z-40 border-b bg-background/85 backdrop-blur supports-[backdrop-filter]:bg-background/70">
      <div className="container-page flex h-16 items-center gap-4">
        <MobileNav items={items} signedIn={Boolean(user)} />
        <Logo />
        <MainNav items={items} />
        <div className="ml-auto flex items-center gap-2">
          {user ? (
            <UserMenu
              name={user.fullName || user.email}
              email={user.email}
              photo={user.profilePhoto}
              isAdmin={hasRole(user, "admin")}
              isProvider={isProvider}
              pendingDecisions={pendingDecisions}
            />
          ) : (
            <>
              <Button asChild variant="ghost" size="lg" className="hidden sm:inline-flex">
                <Link href="/login">Sign in</Link>
              </Button>
              <Button asChild size="lg">
                <Link href="/register">Join</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
