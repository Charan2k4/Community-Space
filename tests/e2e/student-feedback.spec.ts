import { expect, test, type Page } from "@playwright/test";
import { login, users } from "./fixtures";

/**
 * Regression tests for the student feedback (docs/STUDENT_FEEDBACK_IMPLEMENTATION.md).
 * Tests that change roles use the dedicated "newcomer" account, so the shared
 * seeker / owner / representative accounts keep their original roles.
 */

const footer = (page: Page) => page.getByRole("contentinfo");

test.describe("footer links", () => {
  test("signed out: every account and provider link has its own destination", async ({ page }) => {
    await page.goto("/how-it-works");
    const f = footer(page);
    const href = async (name: string) => (await f.getByRole("link", { name, exact: true }).getAttribute("href")) ?? "";

    expect(await href("Sign in")).toBe("/login");
    expect(await href("Create an account")).toBe("/register");
    const org = new URL(await href("Register an Organisation"), "http://x");
    expect(org.pathname + org.search).toContain("/register?as=organization");
    expect(org.searchParams.get("next")).toBe("/dashboard/organizations/new");
    const list = new URL(await href("List a Space"), "http://x");
    expect(list.searchParams.get("as")).toBe("owner");
    expect(list.searchParams.get("next")).toBe("/dashboard/spaces/new");

    // Following "Register an Organisation" opens the organisation sign-up, not the generic one.
    await f.getByRole("link", { name: "Register an Organisation" }).click();
    await expect(page.getByRole("heading", { name: "Register your organisation" })).toBeVisible();
  });

  test("signed in: provider links open the forms and Sign out is a real sign-out", async ({ page }) => {
    const { seeker } = users();
    await login(page, seeker);
    await page.goto("/how-it-works");
    const f = footer(page);
    await expect(f.getByRole("link", { name: "Register an Organisation" })).toHaveAttribute("href", "/dashboard/organizations/new");
    await expect(f.getByRole("link", { name: "List a Space" })).toHaveAttribute("href", "/dashboard/spaces/new");
    await expect(f.getByRole("link", { name: "Sign in", exact: true })).toHaveCount(0);

    await f.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });
});

test.describe("sign-out everywhere", () => {
  test("from the dashboard sidebar", async ({ page }) => {
    const { seeker } = users();
    await login(page, seeker);
    await page.getByRole("navigation", { name: "Dashboard" }).getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("banner").getByRole("link", { name: "Sign in" })).toBeVisible();
    await page.goto("/dashboard/requests");
    await expect(page).toHaveURL(/\/login/);
  });

  test("from the mobile menu", async ({ browser }) => {
    const { seeker } = users();
    const context = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true });
    const page = await context.newPage();
    await login(page, seeker);
    await page.goto("/explore");
    await page.getByRole("button", { name: "Open menu" }).click();
    const sheet = page.getByRole("dialog");
    await expect(sheet.getByText("Space Seeker")).toBeVisible();
    await sheet.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    await page.getByRole("button", { name: "Open menu" }).click();
    await expect(page.getByRole("dialog").getByRole("link", { name: "Sign in" })).toBeVisible();
    await context.close();
  });
});

test.describe("roles, List a Space and organisations (newcomer account)", () => {
  test("List a Space offers a one-click owner role to an account without it", async ({ page }) => {
    const { newcomer } = users();
    await login(page, newcomer);
    await expect(page.getByRole("list", { name: "Your roles" }).getByRole("listitem")).toHaveText(["Space Seeker"]);

    await page.getByRole("banner").getByRole("link", { name: "List a Space" }).click();
    await expect(page).toHaveURL(/\/dashboard\/spaces\/new$/);
    await expect(page.getByRole("heading", { name: "One step before you list a space" })).toBeVisible();
    await page.getByRole("button", { name: "Turn on Space Owner and continue" }).click();
    await expect(page.getByLabel("Space name")).toBeVisible();

    // The form has exactly one native control per option: no Radix buttons, no hidden duplicates.
    expect(await page.locator('form [role="checkbox"], form [role="radio"]').count()).toBe(0);
    expect(await page.locator('form input[aria-hidden="true"], form select[aria-hidden="true"]').count()).toBe(0);
    const facilities = page.getByRole("group", { name: "Facilities" }).getByRole("checkbox");
    const facilityNames = await facilities.evaluateAll((els) => els.map((e) => (e as HTMLInputElement).value));
    expect(new Set(facilityNames).size).toBe(facilityNames.length);
    await expect(page.getByRole("checkbox", { name: "Other activities" })).toHaveCount(1);

    await page.goto("/dashboard");
    await expect(page.getByRole("list", { name: "Your roles" })).toContainText("Space Owner");
  });

  test("a signed-in account registers an organisation without a second account", async ({ page }) => {
    const { newcomer, runId } = users();
    const orgName = `E2E Mahila Collective ${runId}`;
    await login(page, newcomer);

    // The old flow bounced signed-in users back to the dashboard; now it opens the form.
    await page.goto("/register?as=organization");
    await expect(page).toHaveURL(/\/dashboard\/organizations\/new$/);
    await expect(page.getByRole("heading", { name: "Register an Organisation" })).toBeVisible();

    await page.getByLabel("Organisation name").fill(orgName);
    await page.getByLabel("Type", { exact: true }).selectOption({ label: "NGO" });
    await page.getByRole("button", { name: "Create organisation" }).click();
    await expect(page).toHaveURL(/\/dashboard\/organizations\/[0-9a-f-]{36}$/);
    await expect(page.getByRole("heading", { name: orgName })).toBeVisible();

    // The dashboard shows every role the account holds and the organisation it represents.
    await page.goto("/dashboard");
    const roles = page.getByRole("list", { name: "Your roles" });
    await expect(roles).toContainText("Space Seeker");
    await expect(roles).toContainText("Space Owner");
    await expect(roles).toContainText("Organisation Representative");
    await expect(page.getByText("Representing")).toBeVisible();
    await expect(page.getByRole("link", { name: orgName }).first()).toBeVisible();
  });
});

test.describe("Explore Spaces filters", () => {
  test("every applied filter is a removable chip, in sync with the URL and the panel", async ({ page }) => {
    await page.goto("/explore?women=women_friendly,childcare&facility=projector");
    const applied = page.getByRole("region", { name: "Applied filters" });
    await expect(applied.getByRole("link", { name: /Women-friendly/ })).toBeVisible();
    await expect(applied.getByRole("link", { name: /Childcare available/ })).toBeVisible();
    await expect(applied.getByRole("link", { name: /Projector/ })).toBeVisible();

    const panel = page.getByRole("complementary", { name: "Filters" });
    await expect(panel.getByRole("checkbox", { name: "Childcare available" })).toBeChecked();

    // Removing one chip removes exactly that filter, from the URL and from the panel.
    await applied.getByRole("link", { name: /Childcare available/ }).click();
    await expect(page).toHaveURL(/women=women_friendly(&|$)/);
    await expect(page).not.toHaveURL(/childcare/);
    await expect(applied.getByRole("link", { name: /Childcare available/ })).toHaveCount(0);
    await expect(panel.getByRole("checkbox", { name: "Childcare available" })).not.toBeChecked();
    await expect(panel.getByRole("checkbox", { name: "Women-friendly" })).toBeChecked();

    // Ticking a filter in the panel applies it and adds its chip.
    await panel.getByRole("checkbox", { name: "Women-only" }).check();
    await expect(page).toHaveURL(/women_only/);
    await expect(applied.getByRole("link", { name: /Women-only/ })).toBeVisible();

    // Clear all removes every filter.
    await applied.getByRole("link", { name: "Clear all" }).click();
    await expect(page).toHaveURL(/\/explore$/);
    await expect(page.getByRole("region", { name: "Applied filters" })).toHaveCount(0);
    await expect(panel.getByRole("checkbox", { name: "Women-friendly" })).not.toBeChecked();
  });

  test("activities are grouped and 'Other activities' appears once", async ({ page }) => {
    await page.goto("/explore");
    const panel = page.getByRole("complementary", { name: "Filters" });
    await expect(panel.getByRole("checkbox", { name: "Other activities" })).toHaveCount(1);
    await expect(panel.getByRole("group", { name: "Women-focused activities" })).toBeVisible();
    await expect(panel.getByRole("group", { name: "NGO and community programmes" })).toBeVisible();
  });

  test("old ?collection= links redirect to visible filters", async ({ page }) => {
    await page.goto("/explore?collection=women&q=hall");
    await expect(page).toHaveURL(/\/explore\?q=hall&women=women_friendly$/);
    await expect(page.getByRole("heading", { level: 1, name: "Women-Friendly Spaces" })).toBeVisible();
    await expect(page.getByRole("region", { name: "Applied filters" }).getByRole("link", { name: /Women-friendly/ })).toBeVisible();
  });
});

test("homepage: search, both calls to action and the women's section work", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Unused spaces, opened up for community good.");
  const hero = page.getByRole("region", { name: /Unused spaces/ });
  await expect(hero.getByRole("link", { name: "Explore Spaces" })).toHaveAttribute("href", "/explore");
  await expect(hero.getByRole("link", { name: "List a Space" })).toHaveAttribute("href", /\/register\?as=owner/);

  const women = page.getByRole("region", { name: "Spaces That Empower Women" });
  await expect(
    women.getByText("Discover welcoming spaces for women-led initiatives, learning, entrepreneurship, skill development and community programmes."),
  ).toBeVisible();
  for (const name of ["Women-led businesses", "Skill development", "Community groups", "NGO initiatives"]) {
    await expect(women.getByRole("heading", { name })).toBeVisible();
  }

  await page.getByRole("search", { name: "Search spaces" }).getByLabel("Where?").fill("Pune");
  await page.getByRole("search", { name: "Search spaces" }).getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/explore\?(.*&)?location=Pune/);
});
