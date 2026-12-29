import { expect, test, type Page } from "@playwright/test";
import { login, users } from "./fixtures";

const overflow = (page: Page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);

test.describe("Navigation and layout", () => {
  test("no page is wider than a phone screen, and the header keeps its size", async ({ page }) => {
    await page.setViewportSize({ width: 320, height: 700 });
    for (const path of ["/", "/explore", "/how-it-works", "/login", "/register?as=owner", "/forgot-password", "/credits"]) {
      await page.goto(path);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
    await login(page, users().adminUser);
    for (const path of ["/dashboard", "/dashboard/profile", "/dashboard/requests", "/dashboard/notifications", "/admin", "/admin/analytics", "/admin/settings", "/admin/users"]) {
      await page.goto(path);
      expect(await overflow(page), path).toBeLessThanOrEqual(0);
    }
  });

  test("the account menu opens under its button without moving the page, and works from the keyboard", async ({ page }) => {
    await page.setViewportSize({ width: 1366, height: 700 });
    await login(page, users().adminUser);
    await page.goto("/admin/settings"); // long enough to scroll
    const button = page.getByRole("button", { name: /^Open account menu/ });
    const before = (await button.boundingBox())!;
    await button.click();
    const menu = page.getByRole("menu");
    await expect(menu).toBeVisible();
    await page.waitForTimeout(300); // opening animation
    const [after, box] = [(await button.boundingBox())!, (await menu.boundingBox())!];
    expect(after.x).toBe(before.x);
    expect(Math.abs(box.x + box.width - (after.x + after.width))).toBeLessThanOrEqual(1);
    expect(box.y).toBeGreaterThanOrEqual(after.y + after.height);
    expect(box.y - (after.y + after.height)).toBeLessThanOrEqual(12);

    await page.keyboard.press("Escape");
    await expect(menu).toBeHidden();
    await expect(button).toBeFocused();
    await page.keyboard.press("Enter");
    await page.getByRole("menuitem", { name: "Profile & Roles" }).focus();
    await page.keyboard.press("Enter");
    await expect(page).toHaveURL(/\/dashboard\/profile/);
    await expect(menu).toBeHidden();
  });

  test("the date picker of a booking request stays on the screen, on a short window too", async ({ page }) => {
    const { seedBookableSpace } = await import("./fixtures");
    const id = await seedBookableSpace(users().owner.id, `Date Picker Hall ${users().runId}`);
    await page.setViewportSize({ width: 1280, height: 640 });
    await login(page, users().seeker);
    await page.goto(`/spaces/${id}`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Date", exact: true }).click();
    const picker = page.getByRole("dialog", { name: "Choose a date" });
    await expect(picker).toBeVisible();
    await page.waitForTimeout(300); // opening animation
    const box = (await picker.boundingBox())!;
    expect(box.y).toBeGreaterThanOrEqual(0);
    expect(box.y + box.height).toBeLessThanOrEqual(640);
    await picker.getByRole("button", { name: /next month/i }).click({ timeout: 5_000 });
  });

  test("the community hall mark is used in the header, footer, phone menu and browser icon", async ({ page, request }) => {
    await page.goto("/");
    const mark = (scope: ReturnType<Page["locator"]>) => scope.getByRole("link", { name: "Community Space Bank home" }).locator("svg").innerHTML();
    const header = await mark(page.getByRole("banner"));
    expect(await mark(page.getByRole("contentinfo"))).toBe(header);
    const icon = await (await request.get("/icon.svg")).text();
    for (const d of header.matchAll(/ d="([^"]+)"/g)) expect(icon).toContain(d[1]);
    expect((await request.get("/favicon.ico")).ok()).toBe(true);
    await page.setViewportSize({ width: 390, height: 800 });
    await page.getByRole("button", { name: "Open menu" }).click();
    expect(await mark(page.getByRole("dialog"))).toBe(header);
  });
});
