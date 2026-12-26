import { expect, test } from "@playwright/test";
import { admin } from "../integration/live/helpers";
import { expectNotification, login, open, openAs, seedBookableSpace, users } from "./fixtures";

const ADMIN_PAGES = ["", "/listings", "/verifications", "/reports", "/users", "/organizations", "/analytics", "/settings", "/audit"];

test.describe("administration", () => {
  test("every page is closed to visitors and ordinary accounts, by address as well as by link", async ({ page, browser }) => {
    const { owner, adminUser } = users();
    const visitor = await browser.newPage();
    for (const p of [...ADMIN_PAGES, `/users/${owner.id}`]) {
      await visitor.goto(`/admin${p}`);
      await expect(visitor, p).toHaveURL(/\/login\?next=/);
    }
    await visitor.context().close();

    await login(page, owner);
    for (const p of [...ADMIN_PAGES, `/users/${adminUser.id}`]) {
      await page.goto(`/admin${p}`);
      await expect(page.getByText("The admin area is limited to platform administrators."), p).toBeVisible();
      await expect(page.getByRole("navigation", { name: "Administration" }), p).toHaveCount(0);
      await expect(page.getByText(adminUser.email), p).toHaveCount(0);
    }
  });

  test("an administrator can open every page and the current one is marked", async ({ page }) => {
    const { adminUser } = users();
    await login(page, adminUser);
    for (const p of ADMIN_PAGES) {
      await page.goto(`/admin${p}`);
      await expect(page.getByRole("heading", { level: 1 }), p).toBeVisible();
      const current = page.getByRole("navigation", { name: "Administration" }).locator("a[aria-current]:visible");
      await expect(current, p).toHaveCount(1);
      await expect(current, p).toHaveAttribute("href", `/admin${p}`);
    }
  });

  test("restricting an account stops changes and hides its listings; restoring brings it back", async ({ page, browser }) => {
    const { restricted, adminUser, runId } = users();
    const name = `E2E Restricted Hall ${runId}`;
    const spaceId = await seedBookableSpace(restricted.id, name);
    const adminPage = await openAs(browser, adminUser);
    await open(adminPage, `/admin/users?q=${encodeURIComponent(restricted.email)}`);
    await adminPage.getByRole("link", { name: /Rani Restricted/ }).click();
    await expect(adminPage).toHaveURL(new RegExp(`/admin/users/${restricted.id}`));
    await adminPage.waitForLoadState("networkidle");
    await adminPage.getByLabel("Reason (the person can read it)").fill("Listing details were false (automated test).");
    await adminPage.getByRole("button", { name: "Restrict account" }).click();
    await expect(adminPage.getByRole("button", { name: "Restore account" })).toBeVisible();

    await login(page, restricted);
    await expect(page.getByText("Your account is restricted").first()).toBeVisible();
    expect((await page.request.get(`/api/v1/spaces/${spaceId}`)).status()).toBe(404);
    await open(page, `/dashboard/spaces/${spaceId}`);
    await page.getByRole("button", { name: "Publish again" }).click();
    await expect(page.getByText(/restricted/i).last()).toBeVisible();
    expect((await page.request.get(`/api/v1/spaces/${spaceId}`)).status()).toBe(404);

    await adminPage.getByRole("button", { name: "Restore account" }).click();
    await expect(adminPage.getByRole("button", { name: "Restrict account" })).toBeVisible();
    await expectNotification(page, "Your account is active again", "You can use the platform as before.");

    // The action is on record.
    await adminPage.goto("/admin/audit");
    await expect(adminPage.getByText("Rani Restricted").first()).toBeVisible();
    await adminPage.context().close();
  });

  test("the settings forms save (with unchanged values: this is the shared project)", async ({ page }) => {
    const { adminUser } = users();
    const settings = async () =>
      JSON.stringify([
        (await admin.from("platform_settings").select("key, value").order("key")).data,
        (await admin.from("verification_checklist_items").select("key, title, guidance, claim, is_required, evidence_required, allow_not_applicable, is_active, sort_order").order("key")).data,
      ]);
    const before = await settings();
    await login(page, adminUser);
    await open(page, "/admin/settings");
    const saved = page.locator("[data-sonner-toast]");
    for (const button of ["Save types and activities", "Save limits"]) {
      await page.getByRole("button", { name: button }).click();
      await expect(saved.last()).toBeVisible();
      await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    }
    const item = page.locator("details").filter({ hasText: "Washroom condition" });
    await item.locator("summary").click();
    await item.getByRole("button", { name: "Save item" }).click();
    await expect(item.getByRole("button", { name: "Save item" })).toBeEnabled();
    await expect(page.getByRole("main").getByRole("alert")).toHaveCount(0);
    expect(await settings()).toBe(before);
  });
});
