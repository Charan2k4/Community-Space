import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { DashboardNav, type DashboardNavGroup } from "@/components/layout/dashboard-nav";
import { getPendingDecisionCount } from "@/features/bookings/queries";
import { getMyOrganizations } from "@/features/organizations/queries";
import { hasRole, requireUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Dashboard", template: "%s · Dashboard · Community Space Bank" },
  robots: { index: false },
};

export default async function DashboardLayout({ children }: { children: React.ReactNode }) {
  // The proxy already redirects signed-out visitors; this is the authoritative check.
  const user = await requireUser("/dashboard");
  const isProvider = hasRole(user, "owner") || hasRole(user, "organization_representative");
  const [pending, memberships] = await Promise.all([
    isProvider ? getPendingDecisionCount(user.id) : Promise.resolve(0),
    getMyOrganizations(user.id),
  ]);
  const showOrganizations = hasRole(user, "organization_representative") || memberships.length > 0;

  const groups: DashboardNavGroup[] = [
    {
      items: [
        { href: "/dashboard", label: "Overview", icon: "overview", exact: true },
        { href: "/dashboard/requests", label: "My requests", icon: "requests" },
        { href: "/dashboard/favorites", label: "Favourites", icon: "favorites" },
      ],
    },
  ];
  if (isProvider || showOrganizations) {
    groups.push({
      label: "Hosting",
      items: [
        ...(isProvider
          ? ([
              { href: "/dashboard/spaces", label: "My spaces", icon: "spaces" },
              { href: "/dashboard/bookings", label: "Booking requests", icon: "bookings", badge: pending },
            ] as const)
          : []),
        ...(showOrganizations ? ([{ href: "/dashboard/organizations", label: "Organisations", icon: "organizations" }] as const) : []),
      ],
    });
  }
  groups.push({
    label: "Account",
    items: [
      { href: "/dashboard/profile", label: "Profile & roles", icon: "profile" },
      ...(hasRole(user, "admin") ? ([{ href: "/admin", label: "Admin", icon: "admin" }] as const) : []),
    ],
  });

  return (
    <>
      <SiteHeader />
      <div className="container-page flex-1 py-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
        <aside>
          <DashboardNav groups={groups} />
        </aside>
        <main id="main" className="min-w-0">
          {children}
        </main>
      </div>
    </>
  );
}
