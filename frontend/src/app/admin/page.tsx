import type { Metadata } from "next";
import Link from "next/link";
import { Building2, CalendarCheck, Clock3, ShieldCheck, Users, Warehouse } from "lucide-react";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { PageHeader } from "@/components/common/page-header";
import { StatCard } from "@/components/common/stat-card";
import { ListingStatusBadge, OrgVerificationBadge } from "@/components/common/status-badges";
import { createClient } from "@/lib/supabase/server";
import { PRICING_UNIT_LABELS } from "@/lib/constants";
import { formatDate, formatMoney } from "@/lib/format";
import { getAffordabilitySettings } from "@/features/spaces/queries";
import type { PricingUnit } from "@/types/app";

export const metadata: Metadata = { title: "Overview" };

export default async function AdminPage() {
  const supabase = await createClient();
  const count = async (table: "profiles" | "spaces" | "organizations" | "bookings", filter?: { column: string; value: string }) => {
    let q = supabase.from(table).select("id", { count: "exact", head: true });
    if (filter) q = q.eq(filter.column, filter.value);
    const { count: c } = await q;
    return c ?? 0;
  };

  const [users, spaces, published, orgs, bookings, pending, recentSpaces, recentOrgs, affordability] = await Promise.all([
    count("profiles"),
    count("spaces"),
    count("spaces", { column: "listing_status", value: "published" }),
    count("organizations"),
    count("bookings"),
    count("bookings", { column: "status", value: "pending" }),
    supabase.from("spaces").select("id, space_name, city, listing_status, created_at").order("created_at", { ascending: false }).limit(8),
    supabase.from("organizations").select("id, organization_name, organization_type, verification_status, created_at").order("created_at", { ascending: false }).limit(8),
    getAffordabilitySettings(),
  ]);

  return (
    <div className="space-y-8">
      <PageHeader
        eyebrow={
          <span className="inline-flex items-center gap-1.5">
            <ShieldCheck className="size-4" /> Administrator
          </span>
        }
        title="Platform overview"
        description="Read-only snapshot. Verification, moderation and reporting tools arrive in the next checkpoints."
      />
      <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        <StatCard label="Registered users" value={users} icon={Users} />
        <StatCard label="Spaces" value={spaces} hint={`${published} published`} icon={Warehouse} />
        <StatCard label="Organisations" value={orgs} icon={Building2} />
        <StatCard label="Booking requests" value={bookings} icon={CalendarCheck} tone="success" />
        <StatCard label="Pending decisions" value={pending} icon={Clock3} tone="warning" />
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        <Card>
          <CardHeader>
            <CardTitle className="font-sans text-base">Newest spaces</CardTitle>
          </CardHeader>
          <CardContent>
            {recentSpaces.data?.length ? (
              <ul className="divide-y">
                {recentSpaces.data.map((s) => (
                  <li key={s.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <Link href={`/spaces/${s.id}`} className="block truncate font-medium hover:underline">{s.space_name}</Link>
                      <span className="text-muted-foreground">{s.city} · {formatDate(s.created_at.slice(0, 10), "d MMM yyyy")}</span>
                    </div>
                    <ListingStatusBadge status={s.listing_status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No spaces yet.</p>
            )}
          </CardContent>
        </Card>
        <Card>
          <CardHeader>
            <CardTitle className="font-sans text-base">Newest organisations</CardTitle>
          </CardHeader>
          <CardContent>
            {recentOrgs.data?.length ? (
              <ul className="divide-y">
                {recentOrgs.data.map((o) => (
                  <li key={o.id} className="flex items-center justify-between gap-3 py-2.5 text-sm">
                    <div className="min-w-0">
                      <p className="truncate font-medium">{o.organization_name}</p>
                      <span className="text-muted-foreground">{formatDate(o.created_at.slice(0, 10), "d MMM yyyy")}</span>
                    </div>
                    <OrgVerificationBadge status={o.verification_status} />
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-muted-foreground">No organisations yet.</p>
            )}
          </CardContent>
        </Card>
      </div>

      <Card>
        <CardHeader>
          <CardTitle className="font-sans text-base">Low-cost thresholds</CardTitle>
          <CardDescription>
            Paid spaces at or below these prices are tagged “low cost”. Stored in <code>platform_settings</code> (key{" "}
            <code>affordability</code>); only admins can change them.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <dl className="grid gap-3 sm:grid-cols-3">
            {Object.entries(affordability).map(([unit, max]) => (
              <div key={unit} className="rounded-lg border p-3">
                <dt className="text-xs text-muted-foreground">{PRICING_UNIT_LABELS[unit as PricingUnit] ?? unit}</dt>
                <dd className="font-medium">up to {formatMoney(max)}</dd>
              </div>
            ))}
          </dl>
        </CardContent>
      </Card>
    </div>
  );
}
