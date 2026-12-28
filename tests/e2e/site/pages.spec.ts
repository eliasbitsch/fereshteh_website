import { AxeBuilder } from "@axe-core/playwright";
import type { Page } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

const SIZES = [
  [360, 740],
  [390, 844],
  [768, 1024],
  [1024, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
  [844, 390],
];
const PAGES = [
  "/",
  "/projects/Alpha",
  "/admin/login",
  "/admin/password",
  "/does-not-exist",
];
const ADMIN = ["home", "projects", "experience", "about", "statistics"];

const overflow = (page: Page) =>
  page.evaluate(
    () =>
      document.documentElement.scrollWidth -
      document.documentElement.clientWidth
  );

async function expectAccessible(page: Page) {
  // Colours are only final once everything has faded in.
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.waitForTimeout(400);
  const { violations } = await new AxeBuilder({ page })
    .exclude("iframe")
    .analyze();
  expect(
    violations.map(({ id, nodes }) => `${id}: ${nodes[0].html.slice(0, 120)}`)
  ).toEqual([]);
}

test("home page works without errors and jumps to its sections", async ({
  page,
}) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  const nav = page.getByRole("navigation", { name: "Sections" }).first();
  for (const name of ["Projects", "Experience", "About"]) {
    await nav.getByRole("link", { name }).click();
    await expect(page).toHaveURL(new RegExp(`#${name.toLowerCase()}`));
    await expect(
      page.locator(`#${name.toLowerCase()}`).getByRole("heading").first()
    ).toBeInViewport();
  }
  expect(errors).toEqual([]);
});

test("a project opens from its card and leads back", async ({ page }) => {
  await page.goto("/");
  await page
    .locator("#projects")
    .getByRole("link", { name: /Alpha/ })
    .first()
    .click();
  await expect(page).toHaveURL(/\/projects\/Alpha/);
  await page.getByRole("link", { name: "Back to all projects" }).click();
  await expect(page).toHaveURL(/#projects/);
  await expect(page.locator("#projects")).toBeInViewport();
});

test("an unknown address leads to the projects", async ({ page }) => {
  const answer = await page.goto("/projects/does-not-exist");
  expect(answer?.status()).toBe(404);
  await page.getByRole("link", { name: "See the projects" }).click();
  await expect(page.locator("#projects")).toBeInViewport();
});

test("the theme is remembered", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /theme/i }).first().click();
  await page.getByRole("menuitemradio", { name: "Dark" }).click();
  await expect(page.locator("html")).toHaveClass(/dark/);
  await page.reload();
  await expect(page.locator("html")).toHaveClass(/dark/);
});

test("nothing is wider than the screen", async ({ browser }) => {
  test.setTimeout(180_000);
  for (const [width, height] of SIZES) {
    const context = await browser.newContext({
      baseURL: "http://localhost:3105",
      hasTouch: width < 1000,
      isMobile: width < 700 || height < 500,
      storageState: ".e2e/state.json",
      viewport: { width, height },
    });
    const page = await context.newPage();
    for (const path of [...PAGES, ...ADMIN.map((view) => `/admin#${view}`)]) {
      await page.goto("about:blank");
      await page.goto(path);
      await page.waitForTimeout(150);
      expect(await overflow(page), `${path} at ${width}`).toBeLessThanOrEqual(
        0
      );
    }
    await context.close();
  }
});

for (const colorScheme of ["light", "dark"] as const) {
  test(`accessibility, ${colorScheme}`, async ({ browser }) => {
    test.setTimeout(120_000);
    const context = await browser.newContext({
      baseURL: "http://localhost:3105",
      colorScheme,
      storageState: ".e2e/state.json",
    });
    const page = await context.newPage();
    for (const path of [...PAGES, ...ADMIN.map((view) => `/admin#${view}`)]) {
      await page.goto("about:blank");
      await page.goto(path);
      await test.step(path, () => expectAccessible(page));
    }
    await page.goto("about:blank");
    await page.goto("/admin#projects");
    await page.getByRole("button", { name: "Edit Alpha" }).click();
    await test.step("dialog", () => expectAccessible(page));
    await context.close();
  });
}

test.describe("phone", () => {
  const { defaultBrowserType: _browser, ...pixel } = devices["Pixel 7"];
  test.use(pixel);

  test("the menu opens, leads to a section and closes", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Open menu" }).click();
    const menu = page.getByRole("dialog", { name: "Menu" });
    await menu.getByRole("link", { name: "About" }).click();
    await expect(menu).toBeHidden();
    await expect(page.locator("#about")).toBeInViewport();
  });
});
