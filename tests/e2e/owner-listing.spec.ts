import { expect, test } from "@playwright/test";
import { login, TINY_PNG, users } from "./fixtures";

test.describe("Checkpoints 2 & 3 · listing a space", () => {
  test("an owner creates, publishes, illustrates and schedules a space", async ({ page }) => {
    const { owner, runId } = users();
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
    await page.getByRole("button", { name: "Publish listing" }).click();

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

    // Published listing is visible to the public with its city but not its street address.
    const publicPage = await page.context().browser()!.newPage();
    await publicPage.goto(`/spaces/${spaceId}`);
    await expect(publicPage.getByRole("heading", { name })).toBeVisible();
    await expect(publicPage.getByText(`Listcity${runId}`).first()).toBeVisible();
    await expect(publicPage.getByText("12 Listing Road")).toHaveCount(0);
    // The chosen activities were stored and are shown under their groups.
    const suitable = publicPage.getByRole("region", { name: "Suitable for" });
    await expect(suitable.getByRole("heading", { name: "Women-focused activities" })).toBeVisible();
    await expect(suitable.getByText("Women's networking")).toBeVisible();
    await expect(suitable.getByRole("heading", { name: "NGO and community programmes" })).toBeVisible();
    await expect(suitable.getByText("NGO workshops")).toBeVisible();
    await expect(suitable.getByText("Educational workshops")).toBeVisible();
    await publicPage.close();
  });
});
