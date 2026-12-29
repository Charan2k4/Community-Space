import { readFileSync } from "node:fs";
import path from "node:path";
import { expect, type Browser, type Page } from "@playwright/test";

export interface E2EUser {
  id: string;
  email: string;
  password: string;
}
export interface E2EUsers {
  runId: string;
  owner: E2EUser;
  seeker: E2EUser;
  rep: E2EUser;
  adminUser: E2EUser;
  /** Starts as a plain seeker; the onboarding tests add roles to it, so no other test uses it. */
  newcomer: E2EUser;
  /** Joins an organisation in the organisation scenario. */
  member: E2EUser;
  /** An owner whose account is restricted and restored; nothing else uses it. */
  restricted: E2EUser;
  /** Signs in and out in the session tests. */
  sessionUser: E2EUser;
  /** Gets a new password in the reset test, which ends all its sessions. */
  resetUser: E2EUser;
}

export const AUTH_FILE = path.join(__dirname, ".auth", "users.json");
export const users = (): E2EUsers => JSON.parse(readFileSync(AUTH_FILE, "utf8"));

export async function login(page: Page, user: E2EUser, next?: string) {
  await page.goto(next ? `/login?next=${encodeURIComponent(next)}` : "/login");
  await page.getByLabel("Email").fill(user.email);
  await page.getByLabel("Password", { exact: true }).fill(user.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).toHaveURL(next ? new RegExp(next.replace(/[/?]/g, "\\$&")) : /\/dashboard/);
}

/** Heading of the page shown for things that do not exist or that this person may not see. (Streamed pages answer 200, so tests look at the page.) */
export const NOT_FOUND = "Page not found";

/** A second person in their own browser session. Close it with `page.context().close()`. */
export async function openAs(browser: Browser, user: E2EUser): Promise<Page> {
  const page = await (await browser.newContext()).newPage();
  await login(page, user);
  return page;
}

/** Opens a page and waits until its forms respond (Server Action forms need the page to be interactive). */
export async function open(page: Page, url: string) {
  await page.goto(url);
  await page.waitForLoadState("networkidle");
}

/** The notification with this title about `text`, on the person's own Notifications page. */
export async function expectNotification(page: Page, title: string, text: string | RegExp) {
  await page.goto("/dashboard/notifications");
  await expect(page.getByRole("listitem").filter({ hasText: title }).filter({ hasText: text }).first()).toBeVisible();
}

/** 1×1 PNG for upload tests. */
export const TINY_PNG = Buffer.from(
  "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNkYAAAAAYAAjCB0C8AAAAASUVORK5CYII=",
  "base64",
);

/**
 * Seed a published space with open slots on every day from +2 to +9 days
 * (service role, setup only), so the booking spec does not depend on the
 * weekday it runs on. Returns the space id.
 */
export async function seedBookableSpace(ownerId: string, name: string): Promise<string> {
  const { admin, localDate } = await import("../integration/live/helpers");
  const { data, error } = await admin
    .from("spaces")
    .insert({
      owner_id: ownerId,
      space_name: name,
      category: "community_hall",
      description: "Temporary listing created by the automated end-to-end test suite.",
      address: "7 Secret Lane",
      neighbourhood: "Testnagar",
      city: "E2Etestpur",
      state: "Maharashtra",
      postal_code: "411001",
      capacity: 30,
      suitable_purposes: ["workshop", "meeting"],
      facilities: ["wifi", "chairs"],
      resources: ["Projector"],
      pricing_type: "free",
      listing_status: "published",
    })
    .select("id")
    .single();
  if (error || !data) throw new Error(`seed space failed: ${error?.message}`);
  const slots = Array.from({ length: 8 }, (_, i) => ({
    space_id: data.id,
    available_date: localDate(i + 2),
    start_time: "10:00",
    end_time: "18:00",
  }));
  const { error: slotError } = await admin.from("space_availability").insert(slots);
  if (slotError) throw new Error(`seed slots failed: ${slotError.message}`);
  return data.id;
}
