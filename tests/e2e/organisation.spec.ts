import { expect, test } from "@playwright/test";
import { admin } from "../integration/live/helpers";
import { expectNotification, login, NOT_FOUND, open, openAs, seedBookableSpace, users } from "./fixtures";

test("Scenario E · members of an organisation manage its spaces, and the platform verifies it", async ({ page, browser }) => {
  const { rep, member, seeker, adminUser, runId } = users();
  const orgName = `E2E Learning Trust ${runId}`;
  const spaceName = `E2E Trust Classroom ${runId}`;

  await login(page, rep);
  await open(page, "/dashboard/organizations/new");
  await page.getByLabel("Organisation name").fill(orgName);
  await page.getByLabel("Type", { exact: true }).selectOption({ label: "NGO" });
  await page.getByRole("button", { name: "Create organisation" }).click();
  await expect(page).toHaveURL(/\/dashboard\/organizations\/[0-9a-f-]{36}$/);
  const orgId = page.url().split("/").pop()!;

  const spaceId = await seedBookableSpace(rep.id, spaceName);
  await admin.from("spaces").update({ organization_id: orgId }).eq("id", spaceId);

  // Before joining, the member can neither see the organisation's page nor its space.
  const memberPage = await openAs(browser, member);
  await memberPage.goto(`/dashboard/spaces/${spaceId}`);
  await expect(memberPage.getByRole("heading", { name: NOT_FOUND })).toBeVisible();
  await expect(memberPage.getByText(spaceName)).toHaveCount(0);

  await test.step("a representative adds a colleague", async () => {
    await open(page, `/dashboard/organizations/${orgId}`);
    await page.getByLabel("Add a member by email").fill(member.email);
    await page.getByRole("combobox", { name: "Role", exact: true }).click();
    await page.getByRole("option", { name: /space manager/i }).click();
    await page.getByRole("button", { name: /^Add/ }).click();
    await expect(page.getByText("Mohan Member").first()).toBeVisible();
  });

  await test.step("the colleague manages the space and its requests", async () => {
    await memberPage.goto(`/dashboard/spaces/${spaceId}`);
    await expect(memberPage.getByRole("heading", { name: spaceName })).toBeVisible();
    await open(memberPage, `/dashboard/spaces/${spaceId}/availability`);
    await memberPage.getByRole("button", { name: "Block this time" }).click();
    await expect(memberPage.getByText(/Blocked all day/).first()).toBeVisible();
    await expect(memberPage.getByRole("navigation", { name: "Dashboard" }).getByRole("link", { name: /Booking Requests/ })).toBeVisible();
  });

  await test.step("the platform verifies the organisation", async () => {
    await open(page, `/dashboard/organizations/${orgId}`);
    // Reviewers need something to check, so an empty profile is refused.
    await page.getByRole("button", { name: "Request verification" }).click();
    await expect(page.getByText("Add a description and a contact detail to the organisation first.")).toBeVisible();
    const { error } = await admin.from("organizations").update({ description: "We run evening classes for adult learners.", email: "trust@example.com" }).eq("id", orgId);
    if (error) throw new Error(error.message);
    await page.getByRole("button", { name: "Request verification" }).click();
    await expect(page.getByText("Your request is with the platform team.", { exact: false })).toBeVisible();
    const adminPage = await openAs(browser, adminUser);
    await expectNotification(adminPage, "Organisation to verify", orgName);
    await open(adminPage, `/admin/organizations/${orgId}`);
    await adminPage.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(adminPage.getByText("This organisation is verified.")).toBeVisible();
    await adminPage.context().close();
    await expectNotification(page, "Organisation verified", orgName);
  });

  await test.step("the public page shows the organisation and its space", async () => {
    const visitor = await openAs(browser, seeker);
    await visitor.goto(`/organizations/${orgId}`);
    await expect(visitor.getByRole("heading", { level: 1, name: orgName })).toBeVisible();
    await expect(visitor.getByRole("link", { name: spaceName }).first()).toBeVisible();
    await expect(visitor.getByText(member.email)).toHaveCount(0);
    await visitor.context().close();
  });
  await memberPage.context().close();
});
