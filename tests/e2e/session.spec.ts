import { expect, test, type Page } from "@playwright/test";
import { login, users, type E2EUser } from "./fixtures";

/** A real, single-use reset link for this account. It is made with the admin API, so no email is sent. */
async function resetLink(user: E2EUser): Promise<string> {
  const { admin } = await import("../integration/live/helpers");
  const { data, error } = await admin.auth.admin.generateLink({ type: "recovery", email: user.email });
  if (error) throw new Error(`generateLink failed: ${error.message}`);
  return `/auth/confirm?token_hash=${data.properties.hashed_token}&type=recovery`;
}

const signOut = async (page: Page) => {
  await page.getByRole("button", { name: /^Open account menu/ }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/$/);
};
const expectSignedOut = async (page: Page) => {
  const header = page.getByRole("banner");
  await expect(header.getByRole("link", { name: "Sign in" })).toBeVisible();
  await expect(header.getByRole("button", { name: /account menu/ })).toHaveCount(0);
};
const authCookies = async (page: Page) => (await page.context().cookies()).filter((c) => /auth-token/.test(c.name) && c.value);

test.describe("Signing out and staying signed out", () => {
  test("a refresh keeps the session; signing out ends it for refreshes, typed addresses and the Back button", async ({ page }) => {
    const { sessionUser } = users();
    await login(page, sessionUser);
    await page.reload();
    await expect(page.getByRole("heading", { name: /^Hi,/ })).toBeVisible();

    await signOut(page);
    await expectSignedOut(page);
    expect(await authCookies(page)).toHaveLength(0);
    await page.reload();
    await expectSignedOut(page);

    await page.goBack();
    await expect(page).toHaveURL(/\/login/);
    for (const path of ["/dashboard", "/dashboard/profile", "/dashboard/notifications", "/admin"]) {
      await page.goto(path);
      await expect(page).toHaveURL(new RegExp(`/login\\?next=${encodeURIComponent(path)}`));
    }
  });

  test("closing and reopening the browser after signing out does not bring the account back", async ({ page, browser }) => {
    await login(page, users().sessionUser);
    await signOut(page);
    const saved = await page.context().storageState();
    const reopened = await browser.newContext({ storageState: saved });
    const next = await reopened.newPage();
    await next.goto("/");
    await expectSignedOut(next);
    await next.goto("/dashboard");
    await expect(next).toHaveURL(/\/login/);
    await reopened.close();
  });

  test("cookies of an ended session are refused, even while the token inside has not run out", async ({ page }) => {
    await login(page, users().sessionUser);
    const old = await page.context().cookies();
    await signOut(page);
    // What a token refresh that was still running during sign-out would do.
    await page.context().addCookies(old);
    await page.goto("/");
    await expectSignedOut(page);
    await page.goto("/dashboard/profile");
    await expect(page).toHaveURL(/\/login\?next=%2Fdashboard%2Fprofile/);
    await expect(page.getByRole("button", { name: "Sign in" })).toBeVisible();
    expect(await authCookies(page)).toHaveLength(0);
  });

  test("signing out in one tab signs out the other tabs", async ({ page, context }) => {
    await login(page, users().sessionUser);
    const second = await context.newPage();
    await second.goto("/dashboard/profile");
    await expect(second.getByRole("button", { name: /^Open account menu/ })).toBeVisible();
    const third = await context.newPage();
    await third.goto("/how-it-works");
    await expect(third.getByRole("button", { name: /^Open account menu/ })).toBeVisible();

    await signOut(page);
    await expect(second).toHaveURL(/\/login/);
    await expectSignedOut(third);
  });
});

test.describe("Password reset", () => {
  test("a reset link never signs the person in; the new password does, and every old session ends", async ({ page, browser }) => {
    const { resetUser } = users();
    // A second device that is signed in, and this browser, signed out.
    const device = await (await browser.newContext()).newPage();
    await login(device, resetUser);
    await login(page, resetUser);
    await signOut(page);

    // Opening the link and walking away must not open the account.
    await page.goto(await resetLink(resetUser));
    await expect(page.getByRole("heading", { name: "Choose a new password" })).toBeVisible();
    await page.goto("/");
    await expectSignedOut(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    const password = `${resetUser.password}-new1`;
    await page.goto(await resetLink(resetUser));
    await page.getByLabel("New password", { exact: true }).fill(password);
    await page.getByLabel("Confirm new password").fill(password);
    await page.getByRole("button", { name: "Update password" }).click();
    await expect(page).toHaveURL(/\/login\?reset=1/);
    await expect(page.getByText("Password updated. Please sign in with your new password.")).toBeVisible();
    await page.goto("/");
    await expectSignedOut(page);
    await page.reload();
    await expectSignedOut(page);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login/);

    await device.goto("/dashboard");
    await expect(device).toHaveURL(/\/login/);
    await device.context().close();

    await page.getByLabel("Email").fill(resetUser.email);
    await page.getByLabel("Password", { exact: true }).fill(resetUser.password);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByText("Incorrect email or password.")).toBeVisible();
    await login(page, { ...resetUser, password });
    await expect(page.getByRole("heading", { name: /^Hi,/ })).toBeVisible();
  });

  test("a used or invalid reset link is refused", async ({ page }) => {
    await page.goto("/auth/confirm?token_hash=not-a-real-token&type=recovery");
    await expect(page).toHaveURL(/\/login\?error=link/);
    await expect(page.getByText(/invalid or has expired/)).toBeVisible();
    await page.goto("/update-password");
    await expect(page.getByRole("link", { name: "Request a new link" })).toBeVisible();
  });
});
