import type { Page } from "@playwright/test";
import { expect, test } from "@playwright/test";
import {
  dropFiles,
  openAdmin,
  orderOf,
  pdf,
  projectsOf,
  readSharpness,
  resetProjects,
  watchSharpness,
} from "../helpers";

const AREA =
  '.drop-target:has-text("Drop PDFs here"), .drop-target:has-text("Let go to upload")';
const row = (name: string) => `[data-sortable="${name}"] .drop-target`;

test.beforeEach(({ request }) =>
  resetProjects(request, ["Alpha", "Beta", "Gamma"])
);

/** A colourful PNG drawn by the browser. */
async function picture(page: Page, width = 1600, height = 1200) {
  const base64 = await page.evaluate(
    ([w, h]) => {
      const canvas = document.createElement("canvas");
      canvas.width = w;
      canvas.height = h;
      const draw = canvas.getContext("2d");
      if (draw) {
        draw.fillStyle = "#d33";
        draw.fillRect(0, 0, w, h);
        draw.fillStyle = "#3a3";
        draw.fillRect(0, h / 2, w, h / 2);
      }
      return canvas.toDataURL("image/png").split(",")[1];
    },
    [width, height]
  );
  return {
    name: "cover.png",
    type: "image/png",
    data: Buffer.from(base64, "base64"),
  };
}

test("several PDFs dropped at once become projects", async ({ page }) => {
  await openAdmin(page, "projects");
  await dropFiles(page, AREA, [pdf("Delta", 2), pdf("Epsilon")]);
  await expect(page.locator('[data-sortable="Delta"]')).toBeVisible();
  await expect(page.locator('[data-sortable="Epsilon"]')).toBeVisible();
  await expect(page.locator('[data-sortable="Delta"]')).toContainText("PDF,");
  await page.goto("/projects/Delta");
  await expect(page.getByRole("heading", { name: "Delta" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Zoom in" })).toBeVisible();
});

test("a long PDF is visible early and gets sharper by itself", async ({
  page,
  context,
}) => {
  test.setTimeout(180_000);
  await openAdmin(page, "projects");
  await dropFiles(page, AREA, [pdf("Tall", 16, [800, 2000])]);
  const status = page
    .locator('[data-sortable="Tall"]')
    .getByTestId("preparing");
  await expect(status).toContainText("PDF is still being optimised", {
    timeout: 20_000,
  });
  await expect(status.locator("svg")).toHaveCSS("animation-name", "spin");

  const visitor = await context.newPage();
  await visitor.goto("/projects/Tall");
  const tiles = visitor.locator('.sheet-image[data-shown][src*="-"]');
  await expect(tiles.first()).toBeVisible();
  const early = await tiles.first().getAttribute("src");
  const box = visitor.locator("[data-viewer-scroll]");
  await box.evaluate((e) => {
    e.scrollTop = e.scrollHeight / 2;
  });
  await visitor.waitForTimeout(1500);
  const place = await box.evaluate((e) => e.scrollTop);
  await watchSharpness(visitor);

  // The admin page notices the end, the open project page changes over.
  await expect(status).toBeHidden({ timeout: 120_000 });
  await expect(page.locator('[data-sortable="Tall"]')).toContainText("PDF,");
  const folder = early?.split("/").slice(0, -1).join("/");
  await expect
    .poll(() => visitor.locator(`.sheet-image[src^="${folder}/"]`).count(), {
      timeout: 20_000,
    })
    .toBe(0);
  expect(await box.evaluate((e) => e.scrollTop)).toBe(place);
  expect((await readSharpness(visitor)).blurred).toBe(0);
  // Whoever still has the early version open keeps its pictures.
  expect((await visitor.request.get(early ?? "")).ok()).toBe(true);
  await visitor.close();
});

test("only PDFs are accepted, also when a file only pretends", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  await dropFiles(page, AREA, [
    { name: "notes.txt", type: "text/plain", data: Buffer.from("hi") },
  ]);
  await expect(page.getByText("only be created from PDF")).toBeVisible();
  await dropFiles(page, AREA, [
    { name: "Fake.pdf", type: "application/pdf", data: Buffer.from("hi") },
  ]);
  await expect(page.getByLabel("Uploads").getByRole("alert")).toBeVisible();
  await page.getByRole("button", { name: "Remove" }).click();
  expect(await orderOf(page)).toEqual(["Alpha", "Beta", "Gamma"]);
});

test("cancel, lost connection and retry leave the list intact", async ({
  page,
  request,
}) => {
  await openAdmin(page, "projects");
  let release: () => void = () => undefined;
  await page.route("**/api/admin/projects?name=*", async (route) => {
    await new Promise<void>((resolve) => {
      release = resolve;
    });
    await route.abort().catch(() => undefined);
  });
  await dropFiles(page, AREA, [pdf("Cancelled")]);
  await page.getByRole("button", { name: "Cancel" }).click();
  await expect(page.getByLabel("Uploads")).toBeHidden();
  release();

  await page.unrouteAll();
  await page.route("**/api/admin/projects?name=*", (route) => route.abort());
  await dropFiles(page, AREA, [pdf("Delta")]);
  await expect(page.getByLabel("Uploads").getByRole("alert")).toBeVisible();
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expect(page.locator('[data-sortable="Delta"]')).toBeVisible();
  const keys = (await projectsOf(request)).map((p) => p.key).sort();
  expect(keys).toEqual(["Alpha", "Beta", "Delta", "Gamma"]);
});

test("a PDF dropped on a project replaces it after asking", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  await dropFiles(page, row("Beta"), [pdf("Newer", 5)]);
  const dialog = page.getByRole("dialog");
  await dialog.getByRole("button", { name: "Cancel" }).click();
  await expect(dialog).toBeHidden();
  const before = await (
    await page.request.get("/uploads/projects/Beta.pdf")
  ).body();
  await dropFiles(page, row("Beta"), [pdf("Newer", 5)]);
  await dialog.getByRole("button", { name: "Replace PDF" }).click();
  await expect(dialog).toBeHidden();
  await expect
    .poll(async () =>
      (
        await (await page.request.get("/uploads/projects/Beta.pdf")).body()
      ).equals(before)
    )
    .toBe(false);
  await expect.poll(() => orderOf(page)).toEqual(["Alpha", "Beta", "Gamma"]);
});

test("the same file name offers to replace the existing PDF", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  await dropFiles(page, AREA, [pdf("Alpha", 4)]);
  await page.getByRole("button", { name: "Replace its PDF" }).click();
  await expect(page.getByLabel("Uploads")).toBeHidden();
  expect(await orderOf(page)).toEqual(["Alpha", "Beta", "Gamma"]);
});

test("a picture dropped on a project becomes its cover", async ({ page }) => {
  await openAdmin(page, "projects");
  await dropFiles(page, row("Gamma"), [await picture(page)]);
  const frame = page.getByRole("group", { name: /Visible part/u });
  const box = await frame.boundingBox();
  if (!box) {
    throw new Error("No frame");
  }
  // Drag the picture down, so its upper, red half fills the frame.
  await page.mouse.move(box.x + box.width / 2, box.y + 20);
  await page.mouse.down();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height, {
    steps: 8,
  });
  await page.mouse.up();
  await page.getByRole("button", { name: "Use picture" }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  const cover = page.locator('[data-sortable="Gamma"] img');
  await expect(cover).toBeVisible();
  const src = await cover.getAttribute("src");
  await page.goto("/");
  await expect(
    page
      .locator("#projects img[alt*='Gamma'], #projects a:has-text('Gamma') img")
      .first()
  ).toBeVisible();
  expect(src).toContain("/");
});

test("renaming keeps the place, deleting can be undone", async ({ page }) => {
  await openAdmin(page, "projects");
  await page.getByRole("button", { name: "Edit Beta" }).click();
  await page.getByLabel("Title", { exact: true }).fill("Beta two");
  await page.getByLabel("Subtitle").fill("With a subtitle");
  await page.getByRole("button", { name: "Save", exact: true }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
  await expect
    .poll(() => orderOf(page))
    .toEqual(["Alpha", "Beta two", "Gamma"]);
  await page.getByRole("button", { name: "More actions for Beta two" }).click();
  await page.getByRole("menuitem", { name: "Delete" }).click();
  await expect.poll(() => orderOf(page)).toEqual(["Alpha", "Gamma"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect
    .poll(() => orderOf(page))
    .toEqual(["Alpha", "Beta two", "Gamma"]);
});

test("a dialog asks before typed text is lost", async ({ page }) => {
  await openAdmin(page, "projects");
  await page.getByRole("button", { name: "Edit Alpha" }).click();
  await page.getByLabel("Subtitle").fill("Half typed");
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Subtitle")).toHaveValue("Half typed");
  await page.getByRole("button", { name: /Discard/u }).click();
  await expect(page.getByRole("dialog")).toBeHidden();
});

test("a file dropped next to the target does not leave the page", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  await dropFiles(page, "header", [pdf("Missed")]);
  await expect(page).toHaveURL(/\/admin/u);
  expect(await orderOf(page)).toEqual(["Alpha", "Beta", "Gamma"]);
});

test("resume and portrait: drop, progress, live", async ({ page }) => {
  await openAdmin(page);
  await dropFiles(page, '.drop-target:has-text("newer resume")', [
    pdf("Resume", 2),
  ]);
  await expect(page.getByText("Your new resume is live")).toBeVisible();
  await dropFiles(page, '.drop-target:has-text("new portrait")', [
    await picture(page, 600, 800),
  ]);
  await expect(page.getByText("Your new portrait is live")).toBeVisible();
});
