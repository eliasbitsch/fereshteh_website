import { readFileSync } from "node:fs";
import { expect, test as setup } from "@playwright/test";
import { resetProjects } from "./helpers";

const PASSWORD = "a long test sentence";

setup(
  "choose a password with the one-time link and sign in",
  async ({ page }) => {
    const link = readFileSync(".e2e/link.txt", "utf8").trim();
    await page.goto(link);
    const form = page.getByLabel("New password", { exact: true });
    if (await form.isVisible()) {
      await form.fill("short");
      await page.getByRole("button", { name: "Save password" }).click();
      await expect(page.getByRole("alert").first()).toBeVisible();
      await form.fill(PASSWORD);
      await page.getByRole("button", { name: "Save password" }).click();
      // A second run on the same copy finds the link already used.
      await expect(
        page.getByText(/password is saved|no longer valid|expired/i)
      ).toBeVisible();
    }

    await page.goto("/admin");
    await expect(page).toHaveURL(/\/admin\/login/u);
    await page.getByLabel("E-mail address").fill("admin@example.test");
    await page.getByLabel("Password", { exact: true }).fill("wrong password 1");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("alert").first()).toBeVisible();
    await expect(page.getByLabel("E-mail address")).toHaveValue(
      "admin@example.test"
    );
    await page.getByLabel("Password", { exact: true }).fill(PASSWORD);
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("save-status")).toHaveText(
      "All changes are live"
    );
    await page.context().storageState({ path: ".e2e/state.json" });
    await resetProjects(page.request, ["Alpha", "Beta", "Gamma"]);
  }
);
