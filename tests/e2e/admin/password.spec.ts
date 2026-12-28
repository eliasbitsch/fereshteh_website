import { readFileSync } from "node:fs";
import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";

const EMAIL = "second@example.test";
const FIRST = "the very first sentence";
const SECOND = "another long sentence";

// Own account and own sessions: the shared one must stay signed in.
test.use({ storageState: { cookies: [], origins: [] } });

const field = (page: Page, name: string) =>
  page.getByLabel(name, { exact: true });

async function signIn(page: Page, password: string) {
  await page.goto("/admin/login");
  await field(page, "E-mail address").fill(EMAIL);
  await field(page, "Password").fill(password);
  await page.getByRole("button", { name: "Sign in" }).click();
}

test("changing the password from the account menu", async ({
  page,
  browser,
}) => {
  await page.goto(readFileSync(".e2e/link-second.txt", "utf8").trim());
  await field(page, "New password").fill(FIRST);
  await page.getByRole("button", { name: "Save password" }).click();
  await expect(page.getByText("password is saved")).toBeVisible();

  const status = (p: Page) => p.getByTestId("save-status");
  const context = await browser.newContext();
  const other = await context.newPage();
  await signIn(other, FIRST);
  await expect(status(other)).toBeVisible();
  await signIn(page, FIRST);
  await expect(status(page)).toBeVisible();
  // Nobody is asked to do this.
  await expect(page.getByRole("dialog")).toHaveCount(0);

  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("menuitem", { name: "Change password" }).click();
  const dialog = page.getByRole("dialog", { name: "Change password" });
  const save = dialog.getByRole("button", { name: "Save password" });
  await expect(field(page, "Current password")).toBeFocused();

  await field(page, "Current password").fill("not this one");
  await field(page, "New password").fill("short");
  await save.click();
  await expect(dialog.getByText("Please use at least 12")).toBeVisible();
  await expect(field(page, "New password")).toBeFocused();

  await field(page, "New password").fill(SECOND);
  await save.click();
  await expect(
    dialog.getByText("The current password is not correct")
  ).toBeVisible();

  await field(page, "Current password").fill(FIRST);
  await save.click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Your new password is saved")).toBeVisible();

  await page.reload();
  await expect(status(page)).toBeVisible();
  await other.reload();
  await expect(other).toHaveURL(/\/admin\/login/u);
  await signIn(other, FIRST);
  await expect(other.getByRole("alert").first()).toContainText("not correct");
  await signIn(other, SECOND);
  await expect(status(other)).toBeVisible();
  await context.close();
});
