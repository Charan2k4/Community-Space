import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { DashboardNav, type DashboardNavGroup } from "@/components/layout/dashboard-nav";
import { AccessDenied } from "@/components/common/access-denied";
import { getAdminStatistics } from "@/features/admin/queries";
import { hasRole, requireUser } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";

export const metadata: Metadata = {
  title: { default: PAGE_NAMES.admin, template: `%s · ${PAGE_NAMES.admin} · Community Space Bank` },
  robots: { index: false },
};

/**
 * Administration. Access is decided from the user_roles table (never from
 * client input); admin is granted only by the platform team, never by sign-up.
 * Pages check the role again, and every query is still filtered by RLS.
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(ROUTES.admin);
  if (!hasRole(user, "admin")) {
    return (
      <>
        <SiteHeader />
        <main id="main" className="container-page flex-1 py-8 lg:py-10">
          <AccessDenied description="The admin area is limited to platform administrators. Admin access can't be requested through sign-up." />
        </main>
      </>
    );
  }

  const stats = await getAdminStatistics();
  const groups: DashboardNavGroup[] = [
    { items: [{ href: ROUTES.admin, label: PAGE_NAMES.overview, icon: "overview", exact: true }] },
    {
      label: "Review",
      items: [
        { href: ROUTES.adminListings, label: "Listings", icon: "spaces", badge: stats.pending_listings + stats.edited_listings },
        { href: ROUTES.adminVerifications, label: "Verification", icon: "verifications", badge: stats.pending_verifications },
        { href: ROUTES.adminReports, label: "Reports", icon: "reports", badge: stats.open_reports },
      ],
    },
    {
      label: "People",
      items: [
        { href: ROUTES.adminUsers, label: "Users", icon: "users" },
        { href: ROUTES.adminOrganisations, label: "Organisations", icon: "organizations", badge: stats.pending_organizations },
      ],
    },
    {
      label: "Platform",
      items: [
        { href: ROUTES.adminAnalytics, label: "Analytics", icon: "analytics" },
        { href: ROUTES.adminSettings, label: "Settings", icon: "settings" },
        { href: ROUTES.adminAudit, label: "Audit log", icon: "audit" },
      ],
    },
  ];

  return (
    <>
      <SiteHeader />
      <div className="container-page flex-1 py-6 lg:grid lg:grid-cols-[220px_minmax(0,1fr)] lg:gap-10 lg:py-10">
        <aside>
          <DashboardNav groups={groups} label={PAGE_NAMES.admin} />
        </aside>
        <main id="main" className="min-w-0">{children}</main>
      </div>
    </>
  );
}
