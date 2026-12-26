import { expect, test } from "@playwright/test";
import { login, seedBookableSpace, users } from "./fixtures";

test("the header marks the current section on nested pages, on desktop and mobile", async ({ page }) => {
  const { owner, seeker, runId } = users();
  const spaceId = await seedBookableSpace(owner.id, `E2E Navigation Hall ${runId}`);
  await login(page, seeker);
  const cases: [string, string | null][] = [
    ["/", "Home"],
    ["/explore?q=hall", "Explore Spaces"],
    [`/spaces/${spaceId}`, "Explore Spaces"],
    ["/how-it-works", "How It Works"],
    ["/dashboard/requests", "My Requests"],
    ["/dashboard/spaces/new", "List a Space"],
    ["/dashboard/favorites", null],
  ];
  for (const [url, label] of cases) {
    await page.goto(url);
    const current = page.getByRole("banner").getByRole("navigation").locator("a[aria-current]");
    if (label) await expect(current, url).toHaveText([label]);
    else await expect(current, url).toHaveCount(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  for (const [url, label] of cases.filter(([, l]) => l)) {
    await page.goto(url);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog").locator("a[aria-current]"), url).toHaveText([label!]);
  }
});

test("main pages fit a phone screen and load without script errors", async ({ page }) => {
  const { owner, runId } = users();
  const spaceId = await seedBookableSpace(owner.id, `E2E Phone Hall ${runId}`);
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await page.setViewportSize({ width: 360, height: 780 });
  await login(page, owner);
  for (const url of ["/", "/explore", `/spaces/${spaceId}`, "/how-it-works", "/dashboard", `/dashboard/spaces/${spaceId}/availability`, `/dashboard/spaces/${spaceId}/verification`, "/dashboard/notifications"]) {
    await page.goto(url);
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
    expect(overflow, `${url} scrolls sideways`).toBeLessThanOrEqual(0);
  }
  expect(errors).toEqual([]);
});

test("the read-only API returns public data and never the exact address", async ({ request }) => {
  const { owner, runId } = users();
  const name = `E2E Api Hall ${runId}`;
  const id = await seedBookableSpace(owner.id, name);
  const list = await (await request.get(`/api/v1/spaces?q=${encodeURIComponent(name)}`)).json();
  expect(list.data).toHaveLength(1);
  expect(list.data[0]).toMatchObject({ id, name, city: "E2Etestpur" });
  const one = await request.get(`/api/v1/spaces/${id}`);
  expect(await one.text()).not.toMatch(/Secret Lane|411001|@example\.com/);
  expect((await request.get("/api/v1/spaces/not-an-id")).status()).toBe(404);
  expect((await request.get(`/api/v1/spaces/${id}/schedule?from=2027-01-10&to=2027-01-01`)).status()).toBe(400);
  const impact = (await (await request.get("/api/v1/impact")).json()).data;
  for (const value of Object.values(impact)) expect(typeof value === "number" || value === null || typeof value === "string").toBe(true);
});
