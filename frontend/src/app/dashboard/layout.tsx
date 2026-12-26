import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { DashboardNav, type DashboardNavGroup } from "@/components/layout/dashboard-nav";
import { getPendingDecisionCount } from "@/features/bookings/queries";
import { getUnreadCount } from "@/features/notifications/queries";
import { getMyOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Dashboard · Community Space Bank" },
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The proxy already redirects signed-out visitors; this is the authoritative check.
  const user = await requireUser(ROUTES.dashboard);
  const isProvider = hasRole(user, "owner") || hasRole(user, "organization_representative");
  const [pending, memberships, unread] = await Promise.all([
    isProvider ? getPendingDecisionCount(user.id) : Promise.resolve(0),
    getMyOrganizations(user.id),
    getUnreadCount(),
  ]);

  const groups: DashboardNavGroup[] = [
    {
      items: [
        { href: ROUTES.dashboard, label: PAGE_NAMES.overview, icon: "overview", exact: true },
        { href: ROUTES.myRequests, label: PAGE_NAMES.myRequests, icon: "requests" },
        { href: ROUTES.favourites, label: PAGE_NAMES.favourites, icon: "favorites" },
        { href: ROUTES.enquiries, label: PAGE_NAMES.enquiries, icon: "enquiries" },
        { href: ROUTES.notifications, label: PAGE_NAMES.notifications, icon: "notifications", badge: unread },
      ],
    },
    {
      label: "Hosting",
      // Accounts that do not host yet still see where to start; the pages
      // themselves offer the one-click role activation.
      items: isProvider
        ? [
            { href: ROUTES.mySpaces, label: PAGE_NAMES.mySpaces, icon: "spaces" },
            { href: ROUTES.bookingRequests, label: PAGE_NAMES.bookingRequests, icon: "bookings", badge: pending },
            { href: ROUTES.organisations, label: PAGE_NAMES.organisations, icon: "organizations" },
          ]
        : [
            { href: ROUTES.newSpace, label: PAGE_NAMES.listSpace, icon: "listSpace" },
            memberships.length > 0
              ? { href: ROUTES.organisations, label: PAGE_NAMES.organisations, icon: "organizations" }
              : { href: ROUTES.newOrganisation, label: PAGE_NAMES.registerOrganisation, icon: "organizations" },
          ],
    },
    {
      label: "Account",
      items: [
        { href: ROUTES.profile, label: PAGE_NAMES.profile, icon: "profile" },
        { href: ROUTES.reports, label: PAGE_NAMES.reports, icon: "reports" },
        ...(hasRole(user, "admin") ? ([{ href: ROUTES.admin, label: PAGE_NAMES.admin, icon: "admin" }] as const) : []),
      ],
    },
  ];

  return (
    <>
      <SiteHeader />
      <div className="container-page flex-1 py-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
        <aside>
          <DashboardNav groups={groups} />
        </aside>
        <main id="main" className="min-w-0">
          {user.restriction && (
            <div role="alert" className="mb-6 rounded-lg border border-destructive/30 bg-destructive/5 p-4 text-sm">
              <p className="font-semibold text-destructive">Your account is restricted</p>
              <p className="mt-1">
                You can read your information but not make changes. Reason given by the platform team: {user.restriction.reason}
              </p>
            </div>
          )}
          {children}
        </main>
      </div>
    </>
  );
}
