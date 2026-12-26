import { expect, test } from "@playwright/test";
import { expectNotification, login, NOT_FOUND, open, openAs, seedBookableSpace, users } from "./fixtures";

test("Scenario D · a report is investigated and resolved without exposing the reporter", async ({ page, browser }) => {
  const { owner, seeker, adminUser, runId } = users();
  const name = `E2E Reported Hall ${runId}`;
  const spaceId = await seedBookableSpace(owner.id, name);

  await login(page, seeker);
  await page.goto(`/spaces/${spaceId}`);
  await page.getByRole("link", { name: "Report a problem with this listing" }).click();
  await expect(page.getByText(`About ${name}`)).toBeVisible();
  await page.waitForLoadState("networkidle");
  await page.getByLabel("What is the problem?").selectOption({ label: "Incorrect facilities" });
  await page.getByLabel("What happened?").fill("The projector named in the listing was missing on the day.");
  await page.getByRole("button", { name: "Send report" }).click();
  await expect(page).toHaveURL(/\/dashboard\/reports(\/[0-9a-f-]{36})?$/);

  const adminPage = await openAs(browser, adminUser);
  await expectNotification(adminPage, "New report", name);
  await adminPage.getByRole("listitem").filter({ hasText: "New report" }).filter({ hasText: name }).getByRole("button").first().click();
  await expect(adminPage).toHaveURL(/\/admin\/reports\/[0-9a-f-]{36}/);
  const reportId = adminPage.url().split("/").pop()!;
  await adminPage.waitForLoadState("networkidle");
  await expect(adminPage.getByRole("link", { name: "Sana Seeker" })).toBeVisible();

  await adminPage.getByLabel("Status").selectOption({ label: "Under review" });
  await adminPage.getByLabel("Internal note (optional)").fill("Called the owner; checking the inventory.");
  await adminPage.getByRole("button", { name: "Save" }).click();
  await expect(adminPage.getByRole("listitem").filter({ hasText: "Called the owner; checking the inventory." })).toBeVisible();

  // Closing needs an answer for the reporter.
  await adminPage.getByLabel("Status").selectOption({ label: "Resolved" });
  await adminPage.getByRole("button", { name: "Save" }).click();
  await expect(adminPage.getByRole("main").getByRole("alert")).toBeVisible();
  await adminPage.getByLabel("Status").selectOption({ label: "Resolved" });
  await adminPage.getByLabel("Reply to the reporter").fill("The provider has replaced the projector.");
  await adminPage.getByLabel("Message to the provider (optional)").fill("Please keep the equipment list up to date.");
  await adminPage.getByRole("button", { name: "Save" }).click();
  await expect(adminPage.getByText("Resolved", { exact: true }).first()).toBeVisible();
  await adminPage.context().close();

  // The reporter reads the answer, never the internal note.
  await expectNotification(page, "Your report was updated", /resolved/);
  await page.goto(`/dashboard/reports/${reportId}`);
  await expect(page.getByText("The provider has replaced the projector.")).toBeVisible();
  await expect(page.getByText("Called the owner")).toHaveCount(0);

  // The provider gets the message without the reporter's name, and cannot open the report.
  const ownerPage = await openAs(browser, owner);
  await expectNotification(ownerPage, "Message about your listing", "Please keep the equipment list up to date.");
  const item = ownerPage.getByRole("listitem").filter({ hasText: "Message about your listing" });
  await expect(item).not.toContainText("Sana");
  await ownerPage.goto(`/dashboard/reports/${reportId}`);
  await expect(ownerPage.getByRole("heading", { name: NOT_FOUND })).toBeVisible();
  await expect(ownerPage.getByText("The projector named in the listing")).toHaveCount(0);
  await open(ownerPage, `/admin/reports/${reportId}`);
  await expect(ownerPage.getByText("The admin area is limited to platform administrators.")).toBeVisible();
  await expect(ownerPage.getByText("Called the owner")).toHaveCount(0);
  await ownerPage.context().close();
});
