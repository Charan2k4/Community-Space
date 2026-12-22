import { expect, test } from "@playwright/test";
import { login, seedBookableSpace, users } from "./fixtures";

test("Checkpoint 4 · a signed-in user saves a space to favourites", async ({ page }) => {
  const { owner, rep, runId } = users();
  const name = `E2E Favourite Hall ${runId}`;
  const spaceId = await seedBookableSpace(owner.id, name);

  await login(page, rep);
  await page.goto(`/spaces/${spaceId}`);
  const save = page.getByRole("button", { name: /^Save/ });
  await expect(save).toHaveAttribute("aria-pressed", "false");
  await save.click();
  await expect(page.getByRole("button", { name: /^Saved/ })).toHaveAttribute("aria-pressed", "true");
  // The button updates optimistically; wait for the server to confirm before navigating.
  await expect(page.getByText("Saved to favourites.")).toBeVisible();

  await page.goto("/dashboard/favorites");
  await expect(page.getByRole("link", { name }).first()).toBeVisible();
});
