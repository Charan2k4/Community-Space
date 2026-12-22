import { expect, test } from "@playwright/test";
import { login, seedBookableSpace, users } from "./fixtures";

test.describe("Checkpoints 4 & 5 · discovery and booking", () => {
  test("a seeker finds a space, requests it, the owner accepts, and the address is revealed", async ({ page, browser }) => {
    const { owner, seeker, runId } = users();
    const name = `E2E Booking Hall ${runId}`;
    const spaceId = await seedBookableSpace(owner.id, name);

    // Discovery (anonymous visitors can search too, but sign in first to book).
    await login(page, seeker);
    await page.goto("/explore");
    await page.getByPlaceholder("Search by name, place or activity").fill(name);
    await page.getByPlaceholder("Search by name, place or activity").press("Enter");
    await expect(page.getByRole("link", { name }).first()).toBeVisible();
    await page.getByRole("link", { name }).first().click();
    await expect(page).toHaveURL(new RegExp(`/spaces/${spaceId}`));
    await expect(page.getByText("7 Secret Lane")).toHaveCount(0); // address private before acceptance

    // Request
    await page.getByRole("button", { name: "Date", exact: true }).click();
    await page.locator('[role="grid"] button:not([disabled])').first().click();
    await page.locator("#start-time").click();
    await page.getByRole("option", { name: "10:00 AM" }).click();
    await page.locator("#end-time").click();
    await page.getByRole("option", { name: "12:00 PM" }).click();
    await page.getByLabel("About your activity").fill("Monthly financial literacy session for a women's self-help group.");
    await page.getByLabel("Expected attendees").fill("20");
    await page.getByRole("button", { name: "Request booking" }).click();

    await expect(page).toHaveURL(/\/dashboard\/requests\/[0-9a-f-]{36}\?sent=1/);
    const bookingId = page.url().match(/requests\/([0-9a-f-]{36})/)![1];
    await expect(page.getByText("Your request has been sent")).toBeVisible();
    await expect(page.getByText("Pending").first()).toBeVisible();

    // Owner decides in a separate session.
    const ownerContext = await browser.newContext();
    const ownerPage = await ownerContext.newPage();
    await login(ownerPage, owner);
    await ownerPage.goto(`/dashboard/bookings/${bookingId}`);
    await expect(ownerPage.getByText("Sana Seeker").first()).toBeVisible();
    await ownerPage.getByRole("button", { name: "Accept" }).click();
    await expect(ownerPage.getByText("Accepted").first()).toBeVisible();
    await ownerContext.close();

    // Seeker sees the decision and now the full address.
    await page.goto(`/dashboard/requests/${bookingId}`);
    await expect(page.getByText("Accepted").first()).toBeVisible();
    await expect(page.getByText("7 Secret Lane")).toBeVisible();
  });
});
