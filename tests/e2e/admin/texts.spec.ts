import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import { openAdmin } from "../helpers";

const bio = (page: Page) => page.getByRole("textbox", { name: "Introduction" });
const status = (page: Page) => page.getByTestId("save-status");
const save = (page: Page) => page.getByRole("button", { name: "Save changes" });

let original = "";

test.beforeEach(async ({ page }) => {
  await openAdmin(page);
  original = await bio(page).inputValue();
});

test.afterEach(async ({ page }) => {
  await page.unrouteAll();
  await page.evaluate(() => localStorage.removeItem("admin-text-edits"));
  await openAdmin(page);
  await page.reload();
  if ((await bio(page).inputValue()) !== original) {
    await bio(page).fill(original);
    await save(page).click();
    await expect(status(page)).toHaveText("All changes are live");
  }
});

test("a changed text is live after saving and says so", async ({ page }) => {
  await bio(page).fill("First version");
  await expect(status(page)).toHaveText("1 text not saved yet");
  await save(page).click();
  await expect(status(page)).toHaveText("All changes are live");
  await page.goto("/");
  await expect(page.getByText("First version")).toBeVisible();
});

test("typing survives a reload and another page before saving", async ({
  page,
}) => {
  await bio(page).fill("Not saved yet");
  page.on("dialog", (dialog) => dialog.accept());
  await page.reload();
  await expect(bio(page)).toHaveValue("Not saved yet");
  await page.getByRole("link", { name: "Projects" }).click();
  await page.getByRole("link", { name: "Home" }).click();
  await expect(bio(page)).toHaveValue("Not saved yet");
  await page.keyboard.press("Control+s");
  await expect(status(page)).toHaveText("All changes are live");
});

test("a failed save keeps the text and can be repeated", async ({ page }) => {
  await page.route("**/api/admin/content", (route) => route.abort());
  await bio(page).fill("Written offline");
  await save(page).click();
  await expect(page.getByText("Your text is kept")).toBeVisible();
  await expect(bio(page)).toHaveValue("Written offline");
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(status(page)).toHaveText("All changes are live");
  await page.reload();
  await expect(bio(page)).toHaveValue("Written offline");
});

test("discarded text can be brought back", async ({ page }) => {
  await bio(page).fill("Thrown away");
  await page.getByRole("button", { name: "Discard" }).click();
  await expect(bio(page)).toHaveValue(original);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(bio(page)).toHaveValue("Thrown away");
});

test("an invalid address is marked and shown", async ({ page }) => {
  await page.getByRole("link", { name: "About" }).click();
  const email = page.getByLabel("E-mail address");
  const before = await email.inputValue();
  await email.fill("not an address");
  await page.getByRole("link", { name: "Home" }).click();
  await save(page).click();
  await expect(email).toBeFocused();
  await expect(email).toHaveAttribute("aria-invalid", "true");
  await email.fill(before);
  await expect(status(page)).toHaveText("All changes are live");
});

test("two windows: different fields merge, the same field asks", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await openAdmin(other);
  // Same browser, so drop the shared draft before each window types.
  await bio(other).fill("From the other window");
  await save(other).click();
  await expect(status(other)).toHaveText("All changes are live");

  const name = page.getByLabel("Name", { exact: true });
  const oldName = await name.inputValue();
  await name.fill("Different field");
  await save(page).click();
  await expect(status(page)).toHaveText("All changes are live");
  await expect(bio(page)).toHaveValue("From the other window");
  await name.fill(oldName);
  await save(page).click();
  await expect(status(page)).toHaveText("All changes are live");

  await bio(page).fill("Mine");
  await bio(other).fill("Theirs");
  await save(other).click();
  await expect(status(other)).toHaveText("All changes are live");
  await save(page).click();
  await expect(
    page.getByText("was also changed in another window")
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep mine" }).click();
  await save(page).click();
  await expect(status(page)).toHaveText("All changes are live");
  await page.reload();
  await expect(bio(page)).toHaveValue("Mine");
});

test("signed out while typing: sign in again and save", async ({ page }) => {
  await bio(page).fill("Session was over");
  await page.route("**/api/admin/content", (route) =>
    route.fulfill({ status: 401, json: { error: "Please sign in" } })
  );
  await save(page).click();
  await expect(
    page.getByRole("dialog", { name: "Please sign in again" })
  ).toBeVisible();
  await page.unrouteAll();
  await page.getByLabel("E-mail address").fill("admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a long test sentence");
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect(bio(page)).toHaveValue("Session was over");
  await page.getByRole("button", { name: /Try again|Save changes/u }).click();
  await expect(status(page)).toHaveText("All changes are live");
});

test("switches are live right away and jump back after an error", async ({
  page,
}) => {
  const toggle = page.getByRole("switch", { name: "Available for work" });
  const before = await toggle.isChecked();
  await toggle.click();
  await expect(status(page)).toHaveText("All changes are live");
  await page.reload();
  await expect(toggle).toBeChecked({ checked: !before });
  await page.route("**/api/admin/content", (route) => route.abort());
  await toggle.click();
  await expect(page.getByText("The switch was not saved")).toBeVisible();
  await expect(toggle).toBeChecked({ checked: !before });
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(toggle).toBeChecked({ checked: before });
  await expect(status(page)).toHaveText("All changes are live");
});
