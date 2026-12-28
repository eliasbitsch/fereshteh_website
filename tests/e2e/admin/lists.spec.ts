import { expect, test } from "@playwright/test";
import { dropFiles, openAdmin, orderOf } from "../helpers";

test("experience: add, check dates, edit, delete, undo", async ({ page }) => {
  await openAdmin(page, "experience");
  await expect(page.locator("[data-sortable]").first()).toBeVisible();
  const before = await orderOf(page);
  await page.getByRole("button", { name: "Add experience" }).click();
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByLabel("Job title")).toBeFocused();
  await dialog.getByLabel("Job title").fill("Test designer");
  await dialog.getByLabel("Company").fill("Example Ltd");
  await dialog.getByLabel("Start month").selectOption("March");
  await dialog.getByLabel("Start year").selectOption("2024");
  await dialog.getByLabel("I currently work here").uncheck();
  await dialog.getByLabel("End month").selectOption("January");
  await dialog.getByLabel("End year").selectOption("2023");
  await dialog.getByLabel("Description").fill("Line one\nLine two");
  await dialog.getByRole("textbox", { name: "Skills" }).fill("Figma, Research");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog.getByText("The end is before the start")).toBeVisible();
  await dialog.getByLabel("End year").selectOption("2025");
  await dialog.getByRole("button", { name: "Save" }).click();
  await expect(dialog).toBeHidden();
  await expect.poll(() => orderOf(page)).toEqual(["Test designer", ...before]);

  await page.goto("/");
  await expect(page.getByText("March 2024 - January 2025")).toBeAttached();
  await openAdmin(page, "experience");
  await page
    .getByRole("button", { name: "More actions for Test designer" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect.poll(() => orderOf(page)).toEqual(["Test designer", ...before]);
  await page
    .getByRole("button", { name: "More actions for Test designer" })
    .click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(() => orderOf(page)).toEqual(before);
  await expect(page.getByTestId("save-status")).toHaveText(
    "All changes are live"
  );
});

test("a failed save keeps the dialog and everything typed", async ({
  page,
}) => {
  await openAdmin(page, "experience");
  await page.getByRole("button", { name: "Add experience" }).click();
  await page.getByLabel("Job title").fill("Kept");
  await page.getByLabel("Company").fill("Kept Ltd");
  await page.getByLabel("Description").fill("Kept text");
  await page.route("**/api/admin/content", (route) => route.abort());
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog").getByRole("alert")).toBeVisible();
  await expect(page.getByLabel("Job title")).toHaveValue("Kept");
});

test("skill: the icon follows the name, own icons work", async ({ page }) => {
  await openAdmin(page, "about");
  await expect(page.locator("[data-sortable]").first()).toBeVisible();
  const before = await orderOf(page);
  await page.getByRole("button", { name: "Add skill" }).click();
  await page.getByLabel("Name", { exact: true }).fill("Figma");
  await expect(
    page.getByRole("radio", { name: "Figma", exact: true })
  ).toBeChecked();
  await page.getByLabel("Name", { exact: true }).fill("My tool");
  await page.getByLabel("Website", { exact: true }).fill("example.com");
  await dropFiles(page, '.drop-target:has-text("own icon")', [
    {
      name: "tool.svg",
      type: "image/svg+xml",
      data: Buffer.from(
        '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><circle cx="5" cy="5" r="5"/></svg>'
      ),
    },
  ]);
  await expect(page.locator('dialog img[src*=".svg"]')).toBeVisible();
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect.poll(() => orderOf(page)).toEqual([...before, "My tool"]);
  await page.getByRole("button", { name: "More actions for My tool" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(() => orderOf(page)).toEqual(before);
  await expect(page.getByTestId("save-status")).toHaveText(
    "All changes are live"
  );
});

test("signing out closes the admin area", async ({ browser }) => {
  // Own session, so the shared one of the other tests stays valid.
  const context = await browser.newContext({ storageState: undefined });
  const page = await context.newPage();
  await page.goto("http://localhost:3105/admin/login");
  await page.getByLabel("E-mail address").fill("admin@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("a long test sentence");
  await page.getByRole("button", { name: "Sign in" }).click();
  await page.getByRole("button", { name: "Account" }).click();
  await page.getByRole("menuitem", { name: "Sign out" }).click();
  await expect(page).toHaveURL(/\/admin\/login/u);
  await page.goto("http://localhost:3105/admin");
  await expect(page).toHaveURL(/\/admin\/login/u);
  await context.close();
});
