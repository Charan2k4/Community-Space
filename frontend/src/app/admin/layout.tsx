import type { Metadata } from "next";
import { SiteHeader } from "@/components/layout/site-header";
import { AccessDenied } from "@/components/common/access-denied";
import { hasRole, requireUser } from "@/lib/auth";

export const metadata: Metadata = {
  title: { default: "Admin", template: "%s · Admin · Community Space Bank" },
  robots: { index: false },
};

/**
 * Admin area. Access is decided from the user_roles table (never from client
 * input); admin is granted only by the platform team, never by sign-up.
 * Every query below is still filtered by RLS, which checks private.is_admin().
 */
export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser("/admin");
  const isAdmin = hasRole(user, "admin");
  return (
    <>
      <SiteHeader />
      <main id="main" className="container-page flex-1 py-8 lg:py-10">
        {isAdmin ? (
          children
        ) : (
          <AccessDenied description="The admin area is limited to platform administrators. Admin access can't be requested through sign-up." />
        )}
      </main>
    </>
  );
}
