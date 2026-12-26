import type { Metadata } from "next";
import Link from "next/link";
import { ArrowRight } from "lucide-react";
import { PageHeader } from "@/components/common/page-header";
import { Section } from "@/features/admin/components/admin-ui";
import { AuditList } from "@/features/admin/components/audit-list";
import { getAdminStatistics, getAuditLog } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { PAGE_NAMES, ROUTES } from "@/lib/navigation";
import { cn } from "@/lib/utils";

export const metadata: Metadata = { title: PAGE_NAMES.overview };

export default async function AdminPage() {
  await requireAdmin(ROUTES.admin);
  const [s, audit] = await Promise.all([getAdminStatistics(), getAuditLog({})]);

  const queues = [
    { label: "Listings to approve", value: s.pending_listings, href: `${ROUTES.adminListings}?status=pending_approval` },
    { label: "Approved listings changed since review", value: s.edited_listings, href: ROUTES.adminListings },
    { label: "Verification requests", value: s.pending_verifications, href: ROUTES.adminVerifications },
    { label: "Open reports and complaints", value: s.open_reports, href: ROUTES.adminReports, hint: s.reported_listings > 0 ? `About ${s.reported_listings} ${s.reported_listings === 1 ? "listing" : "listings"}` : undefined },
    { label: "Organisations to verify", value: s.pending_organizations, href: `${ROUTES.adminOrganisations}?status=pending` },
  ];
  const totals: [string, number, string][] = [
    ["Registered users", s.users, ROUTES.adminUsers],
    ["Space seekers", s.seekers, `${ROUTES.adminUsers}?role=seeker`],
    ["Space owners", s.owners, `${ROUTES.adminUsers}?role=owner`],
    ["Organisations", s.organizations, ROUTES.adminOrganisations],
    ["Listings", s.listings, `${ROUTES.adminListings}?status=all`],
    ["Reported listings", s.reported_listings, ROUTES.adminReports],
    ["Booking requests", s.bookings, ROUTES.adminAnalytics],
    ["Restricted accounts", s.restricted_users, `${ROUTES.adminUsers}?restricted=yes`],
  ];
  const waiting = queues.filter((q) => q.value > 0);

  return (
    <div className="space-y-10">
      <PageHeader title="Platform overview" description="What needs a decision, and what has been happening." />

      <Section title="Waiting for you">
        {waiting.length === 0 ? (
          <p className="rounded-lg border bg-card p-5">Nothing is waiting for a decision.</p>
        ) : (
          <ul className="divide-y rounded-lg border bg-card">
            {waiting.map((q) => (
              <li key={q.label}>
                <Link href={q.href} className="group flex items-center gap-4 px-4 py-3.5 hover:bg-muted/50">
                  <span className="w-10 text-right font-heading text-3xl leading-none text-primary tabular-nums">{q.value}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-medium">{q.label}</span>
                    {q.hint && <span className="block text-sm text-muted-foreground">{q.hint}</span>}
                  </span>
                  <ArrowRight className="size-4 text-muted-foreground transition-transform group-hover:translate-x-1" aria-hidden="true" />
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Totals">
        <dl className="grid grid-cols-2 border-t sm:grid-cols-4">
          {totals.map(([label, value, href], i) => (
            <div key={label} className={cn("relative flex flex-col border-b py-4 pr-3 hover:bg-muted/50", i % 4 !== 0 && "sm:border-l sm:pl-4", i % 2 !== 0 && "max-sm:border-l max-sm:pl-4")}>
              <dt className="order-2 text-sm text-muted-foreground">
                <Link href={href} className="after:absolute after:inset-0 hover:underline">{label}</Link>
              </dt>
              <dd className="order-1 text-2xl font-semibold tabular-nums">{value}</dd>
            </div>
          ))}
        </dl>
      </Section>

      <Section title="Recent administrator actions">
        <AuditList entries={audit.rows.slice(0, 5)} />
        {audit.total > 5 && (
          <Link href={ROUTES.adminAudit} className="text-sm font-medium text-primary underline-offset-4 hover:underline">See the full audit log</Link>
        )}
      </Section>
    </div>
  );
}
