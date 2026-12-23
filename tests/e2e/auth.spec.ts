import { expect, test } from "@playwright/test";
import { login, users } from "./fixtures";

test.describe("Checkpoint 1 · authentication and access", () => {
  test("registration offers the three account types and validates input before submitting", async ({ page }) => {
    await page.goto("/register?as=owner");
    const nav = page.getByRole("navigation", { name: "Account type" });
    await expect(nav.getByRole("link", { name: "List a space" })).toHaveAttribute("aria-current", "page");
    await expect(page.getByRole("heading", { name: "Share a space you have" })).toBeVisible();
    // No "Admin" account type is offered anywhere in public registration.
    await expect(nav.getByRole("link")).toHaveCount(3);
    await expect(nav).not.toContainText(/admin/i);

    await nav.getByRole("link", { name: "Organisation" }).click();
    await expect(page.getByRole("heading", { name: "Register your organisation" })).toBeVisible();

    // Client-side validation only: the form is never submitted, so no email is sent.
    await page.getByLabel("Full name").fill("A");
    await page.getByLabel("Work email").fill("not-an-email");
    await page.getByLabel("Password", { exact: true }).fill("short");
    await page.getByLabel("Confirm password").fill("different");
    await page.getByRole("button", { name: "Create organisation account" }).click();
    await expect(page.getByText("Enter your full name.")).toBeVisible();
    await expect(page.getByText("Use at least 8 characters.")).toBeVisible();
    await expect(page).toHaveURL(/\/register/);
  });

  test("wrong password shows a clear error", async ({ page }) => {
    const { seeker } = users();
    await page.goto("/login");
    await page.getByLabel("Email").fill(seeker.email);
    await page.getByLabel("Password", { exact: true }).fill("definitely-wrong-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await expect(page).toHaveURL(/\/login/);
  });

  test("protected pages redirect to sign-in and return afterwards", async ({ page }) => {
    const { seeker } = users();
    await page.goto("/dashboard/favorites");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Ffavorites/);
    await page.getByLabel("Email").fill(seeker.email);
    await page.getByLabel("Password", { exact: true }).fill(seeker.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page).toHaveURL(/\/dashboard\/favorites/);
    await expect(page.getByRole("heading", { name: "Favourites" })).toBeVisible();
  });

  test("signed-in users skip the auth pages and land on the requested page, query string included", async ({ page }) => {
    const { seeker } = users();
    await login(page, seeker);
    await page.goto(`/login?next=${encodeURIComponent("/explore?q=hall")}`);
    await expect(page).toHaveURL(/\/explore\?q=hall$/);
    await page.goto(`/register?next=${encodeURIComponent("//evil.example")}`);
    await expect(page).toHaveURL(/localhost:\d+\/dashboard$/);
  });

  test("dashboard greets the user and sign-out from the account menu ends the session", async ({ page }) => {
    const { seeker } = users();
    await login(page, seeker);
    await expect(page.getByRole("heading", { name: "Hi, Sana" })).toBeVisible();
    await page.getByRole("button", { name: "Open account menu" }).click();
    await page.getByRole("menuitem", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/$/);
    // The header switches to the signed-out state straight away.
    const header = page.getByRole("banner");
    await expect(header.getByRole("link", { name: "Sign in" })).toBeVisible();
    await expect(header.getByRole("button", { name: "Open account menu" })).toHaveCount(0);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);
  });

  test("the admin area is closed to ordinary users and open to a granted admin", async ({ page, browser }) => {
    const { seeker, adminUser } = users();
    await login(page, seeker);
    await page.goto("/admin");
    await expect(page.getByText("The admin area is limited to platform administrators.")).toBeVisible();
    await expect(page.getByRole("heading", { name: "Platform overview" })).toHaveCount(0);

    const adminContext = await browser.newContext();
    const adminPage = await adminContext.newPage();
    await login(adminPage, adminUser);
    await adminPage.goto("/admin");
    await expect(adminPage.getByRole("heading", { name: "Platform overview" })).toBeVisible();
    await adminContext.close();
  });
});
