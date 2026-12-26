import { expect, test } from "@playwright/test";
import { expectNotification, login, open, openAs, TINY_PNG, users } from "./fixtures";

test.describe("Scenario A · listing, approval and publication", () => {
  test("an owner lists a space with photos and times, and it is public only after approval", async ({ page, browser }) => {
    const { owner, adminUser, runId } = users();
    const name = `E2E Listing Hall ${runId}`;
    await login(page, owner);

    await page.goto("/dashboard/spaces/new");
    await page.getByLabel("Space name").fill(name);
    await page.getByLabel("Description").fill("A bright ground-floor hall used for evening classes and meetings.");
    await page.getByLabel("Street address").fill("12 Listing Road");
    await page.getByLabel("Neighbourhood / locality").fill("Kothrud");
    await page.getByLabel("City", { exact: true }).fill(`Listcity${runId}`);
    await page.getByLabel("State").fill("Maharashtra");
    await page.getByLabel("PIN / postal code").fill("411038");
    await page.getByLabel("Maximum people").fill("25");
    // One native checkbox per activity, grouped by the shared taxonomy.
    const activities = page.getByRole("group", { name: "Suitable activities" });
    await activities.getByRole("checkbox", { name: "Educational workshops" }).check();
    await activities.getByRole("checkbox", { name: "Women's networking" }).check();
    await activities.getByRole("checkbox", { name: "NGO workshops" }).check();
    await expect(activities.getByRole("checkbox", { name: "Other activities" })).toHaveCount(1);
    await page.getByRole("button", { name: "Save and continue" }).click();

    await expect(page).toHaveURL(/\/dashboard\/spaces\/[0-9a-f-]{36}\?created=1/);
    const spaceId = page.url().match(/spaces\/([0-9a-f-]{36})/)![1];
    await expect(page.getByRole("heading", { name })).toBeVisible();

    // Photos
    await page.goto(`/dashboard/spaces/${spaceId}/photos`);
    // The file input is a hidden native input: wait for hydration so its React handler is attached.
    await page.waitForLoadState("networkidle");
    await page.locator('input[type="file"]').setInputFiles({ name: "hall.png", mimeType: "image/png", buffer: TINY_PNG });
    await expect(page.locator(`img[src*="space-photos"]`).first()).toBeVisible();

    // Availability: weekend + weekday presets cover every day of the week.
    await page.goto(`/dashboard/spaces/${spaceId}/availability`);
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: "Add slots" }).click();
    await expect(page.getByText(/^Added \d+ slots?/)).toBeVisible();

    // An open slot can be changed afterwards.
    const calendar = page.getByRole("region", { name: "Calendar" });
    await calendar.getByRole("button", { name: /^Change hours of 9:00 AM/ }).first().click();
    await calendar.getByRole("combobox", { name: "New end" }).click();
    await page.getByRole("option", { name: "3:00 PM", exact: true }).click();
    await calendar.getByRole("button", { name: "Save" }).click();
    await expect(calendar.getByText("9:00 AM – 3:00 PM").first()).toBeVisible();

    // Not public before it is reviewed.
    const publicPage = await browser.newPage();
    const expectHidden = async () => {
      await publicPage.goto(`/spaces/${spaceId}`);
      await expect(publicPage.getByText("We couldn't find that space")).toBeVisible();
      await expect(publicPage.getByText(name)).toHaveCount(0);
      expect((await publicPage.request.get(`/api/v1/spaces/${spaceId}`)).status()).toBe(404);
    };
    await expectHidden();
    await open(page, `/dashboard/spaces/${spaceId}`);
    await page.getByRole("button", { name: "Submit for approval" }).click();
    await expect(page.getByText("Pending approval").first()).toBeVisible();
    await expectHidden();

    // The administrator is told, asks for a change, and the provider answers it.
    const adminPage = await openAs(browser, adminUser);
    await expectNotification(adminPage, "Listing to review", name);
    await adminPage.goto("/admin/listings");
    await adminPage.getByRole("link", { name: new RegExp(name) }).first().click();
    await expect(adminPage).toHaveURL(new RegExp(`/admin/listings/${spaceId}`));
    await adminPage.waitForLoadState("networkidle");
    await expect(adminPage.getByText("12 Listing Road", { exact: false })).toBeVisible();
    await adminPage.getByRole("button", { name: "Request changes" }).click();
    await expect(adminPage.getByText("Give the reason for this decision.")).toBeVisible();
    await adminPage.getByLabel("Message to the provider").fill("Please say how many fans the hall has.");
    await adminPage.getByRole("button", { name: "Request changes" }).click();
    await expect(adminPage.getByText("Changes requested").first()).toBeVisible();

    await expectNotification(page, "Changes needed on your listing", name);
    await open(page, `/dashboard/spaces/${spaceId}`);
    await expect(page.getByText("Please say how many fans the hall has.").first()).toBeVisible();
    await page.getByRole("button", { name: "Submit again" }).click();
    await expect(page.getByText("Pending approval").first()).toBeVisible();

    await open(adminPage, `/admin/listings/${spaceId}`);
    await adminPage.getByRole("button", { name: "Approve" }).click();
    await expect(adminPage.getByText("Approved").first()).toBeVisible();
    await adminPage.context().close();
    await expectNotification(page, "Listing approved", name);

    // Now public, with its city but not its street address.
    await publicPage.goto(`/spaces/${spaceId}`);
    await expect(publicPage.getByRole("heading", { name })).toBeVisible();
    await expect(publicPage.getByText(`Listcity${runId}`).first()).toBeVisible();
    await expect(publicPage.getByText("12 Listing Road")).toHaveCount(0);
    await expect(publicPage.getByRole("heading", { name: "Available dates" })).toBeVisible();
    // The chosen activities were stored and are shown under their groups.
    const suitable = publicPage.getByRole("region", { name: "Suitable for" });
    await expect(suitable.getByText("Women-focused activities")).toBeVisible();
    await expect(suitable.getByText("Women's networking")).toBeVisible();
    await expect(suitable.getByText("NGO and community programmes")).toBeVisible();
    await expect(suitable.getByText("NGO workshops")).toBeVisible();
    await expect(suitable.getByText("Educational workshops")).toBeVisible();
    await publicPage.context().close();
  });
});
