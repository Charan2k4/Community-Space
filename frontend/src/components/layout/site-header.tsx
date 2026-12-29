import Link from "next/link";
import { getSessionUser, hasRole } from "@/lib/auth";
import { getPendingDecisionCount } from "@/features/bookings/queries";
import { NotificationBell } from "@/features/notifications/components/notification-bell";
import { getUnreadCount } from "@/features/notifications/queries";
import { Button } from "@/components/ui/button";
import { ACTION_LABELS, PAGE_NAMES, ROUTES, listSpaceHref, myRequestsHref } from "@/lib/navigation";
import { Logo } from "./logo";
import { SessionSync } from "./session-sync";
import { MainNav, MobileNav, type NavItem } from "./main-nav";
import { UserMenu } from "./user-menu";

export async function SiteHeader() {
  const user = await getSessionUser();
  const signedIn = Boolean(user);
  const isProvider = hasRole(user, "owner") || hasRole(user, "organization_representative");
  const [pendingDecisions, unread] = await Promise.all([
    user && isProvider ? getPendingDecisionCount(user.id) : 0,
    user ? getUnreadCount() : 0,
  ]);

  // Every destination and label comes from lib/navigation, so the header,
  // footer and dashboard can never disagree about where "List a Space" goes.
  const items: NavItem[] = [
    { id: "home", href: ROUTES.home, label: PAGE_NAMES.home },
    { id: "explore", href: ROUTES.explore, label: PAGE_NAMES.explore },
    { id: "howItWorks", href: ROUTES.howItWorks, label: PAGE_NAMES.howItWorks },
    { id: "myRequests", href: myRequestsHref(signedIn), label: PAGE_NAMES.myRequests },
    { id: "listSpace", href: listSpaceHref(signedIn), label: PAGE_NAMES.listSpace },
  ];

  const account = user
    ? {
        name: user.fullName || user.email,
        email: user.email,
        photo: user.profilePhoto,
        roles: user.roles,
        isAdmin: hasRole(user, "admin"),
        isProvider,
        pendingDecisions,
        unread,
      }
    : null;

  return (
    <header className="sticky top-0 z-40 border-b border-border/80 bg-background/90 backdrop-blur supports-[backdrop-filter]:bg-background/75">
      <SessionSync userId={user?.id ?? null} />
      <div className="container-page flex h-15 items-center gap-2 sm:gap-3">
        <MobileNav items={items} account={account} />
        <Logo />
        <MainNav items={items} />
        <div className="ml-auto flex items-center gap-1.5">
          {account ? (
            <>
              <NotificationBell userId={user!.id} unread={unread} />
              <UserMenu {...account} />
            </>
          ) : (
            <>
              <Button asChild variant="ghost">
                <Link href={ROUTES.login}>{ACTION_LABELS.signIn}</Link>
              </Button>
              {/* On phones there is only room for one; the menu has both. */}
              <Button asChild className="hidden sm:inline-flex">
                <Link href={ROUTES.register}>{ACTION_LABELS.createAccount}</Link>
              </Button>
            </>
          )}
        </div>
      </div>
    </header>
  );
}
