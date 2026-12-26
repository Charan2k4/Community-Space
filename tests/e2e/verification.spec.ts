import { expect, test } from "@playwright/test";
import { admin } from "../integration/live/helpers";
import { expectNotification, login, open, openAs, seedBookableSpace, TINY_PNG, users } from "./fixtures";

test("Scenario C · a women-focused label is verified by an administrator, not by the provider", async ({ page, browser }) => {
  const { owner, seeker, adminUser, runId } = users();
  const name = `E2E Verified Hall ${runId}`;
  const spaceId = await seedBookableSpace(owner.id, name);
  const { error } = await admin.from("space_women_features").update({ women_friendly: true, washroom_available: true }).eq("space_id", spaceId);
  if (error) throw new Error(error.message);

  const visitor = await openAs(browser, seeker);
  const badge = visitor.getByRole("main").getByText("Platform Verified", { exact: true });
  await visitor.goto(`/spaces/${spaceId}`);
  await expect(visitor.getByText("Women-friendly").first()).toBeVisible();
  await expect(badge).toHaveCount(0); // declared, not verified

  await login(page, owner);
  await test.step("the provider answers the checklist and adds evidence", async () => {
    await open(page, `/dashboard/spaces/${spaceId}/verification`);
    await page.getByRole("button", { name: "Start checklist" }).click();
    await expect(page.getByRole("button", { name: "Submit for review" })).toBeVisible();

    // An incomplete checklist is refused.
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByText(/Answer these checklist items first/)).toBeVisible();

    for (const select of await page.getByRole("combobox", { name: /: answer$/ }).all()) await select.selectOption("yes");
    for (const box of await page.getByRole("textbox", { name: /: details$/ }).all()) await box.fill("Checked and described for this automated test.");
    const needsEvidence = page.getByRole("listitem").filter({ hasText: "Evidence needed" });
    for (const [i, item] of (await needsEvidence.all()).entries()) {
      await item.locator('input[type="file"]').setInputFiles({ name: `evidence-${i}.png`, mimeType: "image/png", buffer: TINY_PNG });
      await expect(item.getByRole("link", { name: `evidence-${i}.png` })).toBeVisible();
    }
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("button", { name: "Submit for review" })).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Withdraw request" })).toBeVisible();
  });

  const adminPage = await openAs(browser, adminUser);
  await test.step("the administrator opens the private evidence; nobody else can", async () => {
    await expectNotification(adminPage, "Verification to review", name);
    await adminPage.goto("/admin/verifications");
    await adminPage.getByRole("link", { name: new RegExp(name) }).first().click();
    await expect(adminPage).toHaveURL(/\/admin\/verifications\/[0-9a-f-]{36}/);
    const href = (await adminPage.getByRole("link", { name: "evidence-0.png" }).getAttribute("href"))!;
    expect((await adminPage.request.get(href)).status()).toBe(200);
    expect((await visitor.request.get(href)).status()).toBe(404);
    const anonymous = await browser.newContext();
    expect((await anonymous.request.get(href)).headers()["content-type"]).not.toContain("image/");
    await anonymous.close();
  });

  await test.step("changes are requested, made and accepted", async () => {
    await adminPage.waitForLoadState("networkidle");
    await adminPage.getByRole("button", { name: "Start review" }).click();
    await adminPage.getByRole("alertdialog").getByRole("button", { name: "Start review" }).click();
    await expect(adminPage.getByText("Under review").first()).toBeVisible();
    await adminPage.getByLabel("Message to the provider").fill("Please describe the lighting outside.");
    await adminPage.getByRole("button", { name: "Request changes" }).click();
    await expect(adminPage.getByText("This request is not waiting for a decision.")).toBeVisible();

    await expectNotification(page, "Verification needs changes", name);
    await open(page, `/dashboard/spaces/${spaceId}/verification`);
    await expect(page.getByText("Please describe the lighting outside.").first()).toBeVisible();
    await page.getByRole("button", { name: "Submit for review" }).click();
    await expect(page.getByRole("button", { name: "Submit for review" })).toHaveCount(0);
    await visitor.goto(`/spaces/${spaceId}`);
    await expect(badge).toHaveCount(0); // still not verified

    await open(adminPage, adminPage.url());
    await adminPage.getByRole("button", { name: "Verify", exact: true }).click();
    await expect(adminPage.getByText("This request is not waiting for a decision.")).toBeVisible();
  });

  await test.step("the badge appears publicly and in search, and goes when the claim changes", async () => {
    await expectNotification(page, "Verification approved", name);
    await visitor.goto(`/spaces/${spaceId}`);
    await expect(badge.first()).toBeVisible();
    await visitor.goto(`/explore?q=${encodeURIComponent(name)}&women=verified`);
    await expect(visitor.getByRole("link", { name }).first()).toBeVisible();

    // The provider edits a declared feature, so the review no longer covers the listing.
    await open(page, `/dashboard/spaces/${spaceId}/edit`);
    await page.getByRole("switch", { name: "Separate / accessible washroom" }).uncheck();
    await page.getByRole("button", { name: "Save changes" }).click();
    await expect(page.getByText(/saved|updated/i).first()).toBeVisible();
    await visitor.goto(`/spaces/${spaceId}`);
    await expect(visitor.getByRole("heading", { level: 1, name })).toBeVisible();
    await expect(badge).toHaveCount(0);
  });
  await visitor.context().close();
  await adminPage.context().close();
});
