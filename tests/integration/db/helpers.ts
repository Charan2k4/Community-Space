import pg from "pg";
import { inject } from "vitest";
import { randomUUID } from "node:crypto";

// Return DATE / TIME columns as plain strings (no JS Date time-zone shifts).
pg.types.setTypeParser(1082, (v) => v); // date
pg.types.setTypeParser(1083, (v) => v); // time

export type Row = Record<string, unknown>;

/** A database session that impersonates an API caller, exactly like PostgREST. */
export class Actor {
  constructor(
    private readonly client: pg.Client,
    readonly userId: string | null,
  ) {}

  private get role() {
    return this.userId ? "authenticated" : "anon";
  }

  /** Runs one statement inside its own transaction as this caller. */
  async query<T extends Row = Row>(sql: string, params: unknown[] = []): Promise<T[]> {
    await this.client.query("begin");
    try {
      await this.client.query(
        "select set_config('role', $1, true), set_config('request.jwt.claims', $2, true)",
        [this.role, JSON.stringify(this.userId ? { sub: this.userId, role: "authenticated" } : { role: "anon" })],
      );
      const result = await this.client.query(sql, params);
      await this.client.query("commit");
      return result.rows as T[];
    } catch (error) {
      await this.client.query("rollback");
      throw error;
    }
  }

  /** Runs as the database owner, like the service role: used to set up state. */
  async asDatabaseOwner(sql: string, params: unknown[] = []): Promise<void> {
    await this.client.query(sql, params);
  }

  async one<T extends Row = Row>(sql: string, params: unknown[] = []): Promise<T> {
    const rows = await this.query<T>(sql, params);
    if (rows.length !== 1) throw new Error(`Expected 1 row, got ${rows.length}`);
    return rows[0];
  }
}

export class TestDb {
  private constructor(readonly admin: pg.Client, private readonly extra: pg.Client[] = []) {}

  static async connect(): Promise<TestDb> {
    const admin = new pg.Client({ connectionString: inject("dbUrl") });
    await admin.connect();
    return new TestDb(admin);
  }

  async newClient(): Promise<pg.Client> {
    const c = new pg.Client({ connectionString: inject("dbUrl") });
    await c.connect();
    this.extra.push(c);
    return c;
  }

  async close() {
    for (const c of this.extra) await c.end().catch(() => {});
    await this.admin.end();
  }

  /** Simulates Supabase Auth sign-up (the on_auth_user_created trigger runs). */
  async createUser(opts: { fullName?: string; signupRole?: string; email?: string } = {}): Promise<string> {
    const email = opts.email ?? `test-${randomUUID()}@example.test`;
    const meta: Record<string, string> = { full_name: opts.fullName ?? "Test User" };
    if (opts.signupRole) meta.signup_role = opts.signupRole;
    const { rows } = await this.admin.query(
      "insert into auth.users (email, raw_user_meta_data, email_confirmed_at) values ($1, $2, now()) returning id",
      [email, meta],
    );
    return rows[0].id as string;
  }

  async grantAdmin(userId: string) {
    await this.admin.query("insert into public.user_roles (user_id, role) values ($1, 'admin') on conflict do nothing", [
      userId,
    ]);
  }

  as(userId: string | null, client: pg.Client = this.admin): Actor {
    return new Actor(client, userId);
  }

  anon(): Actor {
    return new Actor(this.admin, null);
  }

  /** Local date in the space time zone (Asia/Kolkata), offset by N days. */
  async localDate(offsetDays = 0): Promise<string> {
    const { rows } = await this.admin.query(
      "select ((now() at time zone 'Asia/Kolkata')::date + $1::int)::text as d",
      [offsetDays],
    );
    return rows[0].d as string;
  }
}

export interface SpaceInput {
  ownerId: string;
  organizationId?: string | null;
  name?: string;
  status?: "draft" | "published" | "unpublished";
  capacity?: number;
  city?: string;
  neighbourhood?: string;
  category?: string;
  purposes?: string[];
  facilities?: string[];
  resources?: string[];
  pricingType?: "free" | "paid" | "discounted";
  price?: number | null;
  unit?: string | null;
  description?: string;
}

/** Providers can only create drafts, so other states are set the way an approval would. */
export async function createSpace(actor: Actor, input: SpaceInput): Promise<string> {
  const row = await actor.one<{ id: string }>(
    `insert into public.spaces (
       owner_id, organization_id, space_name, category, description, address, neighbourhood,
       city, state, postal_code, capacity, suitable_purposes, facilities, resources,
       pricing_type, price_amount, pricing_unit, listing_status)
     values ($1, $2, $3, $4::public.space_category, $5, '12 Test Road', $6, $7, 'Andhra Pradesh', '520001', $8,
             $9::public.space_purpose[], $10::public.space_facility[], $11, $12::public.pricing_type,
             $13, $14::public.pricing_unit, $15::public.listing_status)
     returning id`,
    [
      input.ownerId,
      input.organizationId ?? null,
      input.name ?? "Community Hall",
      input.category ?? "community_hall",
      input.description ?? "A bright, accessible community hall for workshops and meetings.",
      input.neighbourhood ?? "Benz Circle",
      input.city ?? "Vijayawada",
      input.capacity ?? 50,
      input.purposes ?? ["workshop", "meeting"],
      input.facilities ?? ["chairs", "fans"],
      input.resources ?? ["Projector", "Microphone"],
      input.pricingType ?? "free",
      input.price ?? null,
      input.unit ?? null,
      "draft",
    ],
  );
  const status = input.status ?? "published";
  if (status !== "draft") {
    await actor.asDatabaseOwner(
      "update public.spaces set listing_status = $2::public.listing_status, approved_at = now() where id = $1",
      [row.id, status],
    );
  }
  return row.id;
}

export async function addAvailability(actor: Actor, spaceId: string, date: string, start = "09:00", end = "17:00") {
  return actor.one<{ id: string }>(
    `insert into public.space_availability (space_id, available_date, start_time, end_time)
     values ($1, $2, $3, $4) returning id`,
    [spaceId, date, start, end],
  );
}

export interface BookingInput {
  spaceId: string;
  requesterId: string;
  date: string;
  start?: string;
  end?: string;
  attendees?: number;
  resources?: string[];
  organizationId?: string | null;
}

export async function requestBooking(actor: Actor, b: BookingInput): Promise<string> {
  const row = await actor.one<{ id: string }>(
    `insert into public.bookings (space_id, requester_id, organization_id, booking_date, start_time, end_time,
       purpose, activity_description, expected_attendees, resources_required)
     values ($1, $2, $3, $4, $5, $6, 'workshop', 'Weekly tailoring skills workshop for women.', $7, $8)
     returning id`,
    [b.spaceId, b.requesterId, b.organizationId ?? null, b.date, b.start ?? "10:00", b.end ?? "12:00", b.attendees ?? 20, b.resources ?? []],
  );
  return row.id;
}

export function pgError(error: unknown): { code?: string; message: string } {
  const e = error as { code?: string; message?: string };
  return { code: e.code, message: e.message ?? String(error) };
}

/** An accepted booking that already finished; inserted without the "future dates only" trigger. */
export async function createPastBooking(db: TestDb, b: { spaceId: string; requesterId: string; organizationId?: string | null; daysAgo?: number; status?: string }) {
  const date = await db.localDate(-(b.daysAgo ?? 1));
  await db.admin.query("begin");
  try {
    await db.admin.query("set local session_replication_role = replica");
    const { rows } = await db.admin.query(
      `insert into public.bookings (space_id, requester_id, organization_id, booking_date, start_time, end_time, purpose,
         activity_description, expected_attendees, status)
       values ($1, $2, $3, $4, '10:00', '12:00', 'workshop', 'A finished workshop for members.', 25, $5::public.booking_status) returning id`,
      [b.spaceId, b.requesterId, b.organizationId ?? null, date, b.status ?? "accepted"],
    );
    await db.admin.query("commit");
    return rows[0].id as string;
  } catch (error) {
    await db.admin.query("rollback");
    throw error;
  }
}

export async function notificationTypes(db: TestDb, userId: string): Promise<string[]> {
  const rows = await db.as(userId).query<{ type: string }>("select type from public.notifications order by created_at, id");
  return rows.map((r) => r.type);
}
