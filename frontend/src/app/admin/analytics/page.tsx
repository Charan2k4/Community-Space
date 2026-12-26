import type { Metadata } from "next";
import { PageHeader } from "@/components/common/page-header";
import { AdminFilters, Section, oneOf, param, type SearchParams } from "@/features/admin/components/admin-ui";
import { CategoryBars, MonthColumns } from "@/features/admin/components/bar-charts";
import { getAdminStatistics, getMonthlyActivity } from "@/features/admin/queries";
import { requireAdmin } from "@/lib/auth";
import { BOOKING_STATUS_LABELS, CATEGORY_LABELS, REPORT_CATEGORY_LABELS } from "@/lib/constants";
import { formatDate } from "@/lib/format";
import { ROUTES } from "@/lib/navigation";
import type { BookingStatus, ReportCategory, SpaceCategory } from "@/types/app";

export const metadata: Metadata = { title: "Analytics" };

const SERIES = [
  { key: "new_users", title: "New users" },
  { key: "new_listings", title: "New listings" },
  { key: "booking_requests", title: "Booking requests" },
  { key: "bookings_accepted", title: "Requests accepted" },
  { key: "new_reports", title: "Reports" },
] as const;

export default async function AdminAnalyticsPage({ searchParams }: { searchParams: SearchParams }) {
  await requireAdmin(ROUTES.adminAnalytics);
  const months = oneOf(param((await searchParams).months), ["6", "12"] as const, "6");
  const [s, activity] = await Promise.all([getAdminStatistics(), getMonthlyActivity(Number(months))]);
  const figures: [string, number][] = [
    ["Registered users", s.users],
    ["Active organisations", s.active_organizations],
    ["Spaces listed", s.listings],
    ["Spaces approved", s.approved_listings],
    ["Booking requests", s.bookings],
    ["Accepted bookings", s.bookings_by_status.accepted ?? 0],
    ["Rejected bookings", s.bookings_by_status.rejected ?? 0],
    ["Women-friendly spaces", s.women_friendly],
    ["Women-only spaces", s.women_only],
    ["Platform Verified spaces", s.verified],
    ["Complaints and reports", s.reports],
    ["Reports still open", s.open_reports],
  ];

  return (
    <div className="space-y-10">
      <PageHeader title="Analytics" description="Counted from the database when this page opens. Women-focused figures cover public listings only." />

      <dl className="grid grid-cols-2 gap-x-6 border-t sm:grid-cols-3 xl:grid-cols-4">
        {figures.map(([label, value]) => (
          <div key={label} className="flex flex-col border-b py-4">
            <dt className="order-2 text-sm text-muted-foreground">{label}</dt>
            <dd className="order-1 text-3xl font-semibold tabular-nums">{value}</dd>
          </div>
        ))}
      </dl>

      <Section title="Month by month" description="Months follow Indian Standard Time. Accepted requests are counted in the month they were sent.">
        <AdminFilters
          action={ROUTES.adminAnalytics}
          selects={[{ name: "months", label: "Period", value: months, options: [{ value: "6", label: "Last 6 months" }, { value: "12", label: "Last 12 months" }] }]}
        />
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {SERIES.map((series) => (
            <MonthColumns
              key={series.key}
              title={series.title}
              points={activity.map((m) => ({ month: m.month, label: formatDate(m.month, "MMM yyyy"), value: Number(m[series.key]) }))}
            />
          ))}
        </div>
        <details className="rounded-lg border bg-card">
          <summary className="cursor-pointer px-4 py-3 text-sm font-medium">See the same figures as a table</summary>
          <div className="overflow-x-auto border-t">
            <table className="w-full min-w-[36rem] text-sm">
              <thead>
                <tr className="border-b text-left text-muted-foreground">
                  <th scope="col" className="px-4 py-2 font-medium">Month</th>
                  {SERIES.map((x) => <th key={x.key} scope="col" className="px-4 py-2 text-right font-medium">{x.title}</th>)}
                </tr>
              </thead>
              <tbody className="divide-y">
                {activity.map((m) => (
                  <tr key={m.month}>
                    <th scope="row" className="px-4 py-2 text-left font-normal">{formatDate(m.month, "MMM yyyy")}</th>
                    {SERIES.map((x) => <td key={x.key} className="px-4 py-2 text-right tabular-nums">{Number(m[x.key])}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      </Section>

      <div className="grid gap-10 lg:grid-cols-2">
        <Section title="Public listings by type">
          <CategoryBars empty="No public listings yet." rows={Object.entries(s.listings_by_category).map(([k, value]) => ({ label: CATEGORY_LABELS[k as SpaceCategory], value }))} />
        </Section>
        <Section title="Booking requests by status">
          <CategoryBars empty="No booking requests yet." rows={Object.entries(s.bookings_by_status).map(([k, value]) => ({ label: BOOKING_STATUS_LABELS[k as BookingStatus], value }))} />
        </Section>
        <Section title="Reports by category">
          <CategoryBars empty="No reports yet." rows={Object.entries(s.reports_by_category).map(([k, value]) => ({ label: REPORT_CATEGORY_LABELS[k as ReportCategory], value }))} />
        </Section>
      </div>
    </div>
  );
}
