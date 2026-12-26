import { expect, test } from "@playwright/test";
import { localDate } from "../integration/live/helpers";
import { expectNotification, login, open, openAs, seedBookableSpace, users } from "./fixtures";

const dayName = (date: string) =>
  new Intl.DateTimeFormat("en-GB", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(`${date}T00:00:00Z`));

test.describe("Scenario B · discovery, enquiry and booking", () => {
  test("search → question → request → accept → notifications → calendar → cancel", async ({ page, browser }) => {
    const { owner, seeker, runId } = users();
    const name = `E2E Booking Hall ${runId}`;
    const spaceId = await seedBookableSpace(owner.id, name);
    const day = localDate(3);

    await login(page, seeker);
    const ownerPage = await openAs(browser, owner);

    await test.step("find the space", async () => {
      await page.goto("/explore");
      await page.getByPlaceholder("Activity or space name").fill(name);
      await page.getByPlaceholder("Activity or space name").press("Enter");
      await page.getByRole("link", { name }).first().click();
      await expect(page).toHaveURL(new RegExp(`/spaces/${spaceId}`));
      await expect(page.getByText("7 Secret Lane")).toHaveCount(0); // address private before acceptance
    });

    await test.step("ask a question and get the answer", async () => {
      await page.waitForLoadState("networkidle");
      const bell = ownerPage.getByRole("banner").getByRole("link", { name: /^Notifications/ });
      const before = (await bell.getAttribute("aria-label"))!;
      await page.getByLabel("Your question").fill("Is there a ramp at the entrance?");
      await page.getByRole("button", { name: "Send question" }).click();
      await expect(page.getByLabel("Your question")).toHaveValue("");
      // The provider's open page counts it without being reloaded.
      await expect(bell).not.toHaveAttribute("aria-label", before);
      await expectNotification(ownerPage, "New enquiry", name);
      await open(ownerPage, "/dashboard/enquiries");
      const item = ownerPage.getByRole("listitem").filter({ hasText: name });
      await item.getByRole("textbox").fill("Yes, at the side gate.");
      await item.getByRole("button", { name: "Send reply" }).click();
      await expect(item.getByText("Yes, at the side gate.")).toBeVisible();
      await expectNotification(page, "Your enquiry was answered", name);
    });

    let bookingId = "";
    await test.step("choose a day in the calendar and send a request", async () => {
      await open(page, `/spaces/${spaceId}`);
      await page.getByRole("button", { name: "Date", exact: true }).click();
      const calendar = page.getByRole("dialog", { name: "Choose a date" });
      const target = calendar.getByRole("button", { name: `${dayName(day)}, available` });
      if (!(await target.isVisible())) await calendar.getByRole("button", { name: /next month/i }).click();
      await target.click();
      await page.locator("#start-time").selectOption({ label: "10:00 AM" });
      await page.locator("#end-time").selectOption({ label: "12:00 PM" });
      await page.getByLabel("About your activity").fill("Monthly financial literacy session for a women's self-help group.");
      await page.getByLabel("Expected attendees").fill("20");
      await page.getByRole("button", { name: "Request booking" }).click();
      await expect(page).toHaveURL(/\/dashboard\/requests\/[0-9a-f-]{36}\?sent=1/);
      bookingId = page.url().match(/requests\/([0-9a-f-]{36})/)![1];
      await expect(page.getByText("Your request has been sent")).toBeVisible();
      await expect(page.getByText("Pending").first()).toBeVisible();
    });

    const schedule = async () => (await (await page.request.get(`/api/v1/spaces/${spaceId}/schedule?from=${day}&to=${day}`)).json()).data as { kind: string }[];
    await test.step("a pending request is shown but holds nothing", async () => {
      expect((await schedule()).map((e) => e.kind).sort()).toEqual(["available", "pending"]);
    });

    await test.step("the owner is told, sees who is asking, and accepts", async () => {
      await expectNotification(ownerPage, "New booking request", name);
      await open(ownerPage, `/dashboard/bookings/${bookingId}`);
      await expect(ownerPage.getByText("Sana Seeker").first()).toBeVisible();
      await ownerPage.getByRole("button", { name: "Accept" }).click();
      await expect(ownerPage.getByText("Accepted").first()).toBeVisible();
    });

    await test.step("the owner's dashboard lists the upcoming booking with its details", async () => {
      await ownerPage.goto("/dashboard");
      await expect(ownerPage.getByRole("heading", { name: "Upcoming accepted bookings" })).toBeVisible();
      const row = ownerPage.getByRole("link", { name: new RegExp(name) }).filter({ hasText: "Accepted" });
      await expect(row).toContainText("Sana Seeker");
      await expect(row).toContainText("10:00 AM – 12:00 PM");
      await expect(row).toContainText("20");
    });

    await test.step("the seeker is told, sees the address, and the time shows as booked", async () => {
      await expectNotification(page, "Booking accepted", name);
      await page.goto(`/dashboard/requests/${bookingId}`);
      await expect(page.getByText("Accepted").first()).toBeVisible();
      await expect(page.getByText("7 Secret Lane")).toBeVisible();
      expect((await schedule()).map((e) => e.kind).sort()).toEqual(["available", "booked"]);
    });

    await test.step("cancelling frees the time and tells the owner", async () => {
      await open(page, `/dashboard/requests/${bookingId}`);
      await page.getByRole("button", { name: /^Cancel/ }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByRole("button", { name: "Cancel booking" }).click();
      // Exact: the dialog itself says "…see that you cancelled…" while the request is still being sent.
      await expect(page.getByText("Cancelled", { exact: true }).first()).toBeVisible();
      expect((await schedule()).map((e) => e.kind)).toEqual(["available"]);
      await expectNotification(ownerPage, "Booking cancelled", name);
    });
    await ownerPage.context().close();
  });
});
