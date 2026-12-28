import type { Page } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";

const zoomLabel = (page: Page) =>
  page.getByRole("button", { name: /^Zoom \d/ });
const box = (page: Page) => page.locator("[data-viewer-scroll]");
const shownTiles = (page: Page) =>
  page.locator('.sheet-image[data-shown][src*="-"]');

async function open(page: Page) {
  await page.goto("/projects/Alpha");
  await expect(shownTiles(page).first()).toBeVisible();
}

/** Point of the sheet (0 to 1) that is under a place on the screen. */
const pointUnder = (page: Page, x: number, y: number) =>
  page.locator(".sheet").evaluate(
    (sheet, at) => {
      const rect = sheet.getBoundingClientRect();
      return [(at.x - rect.left) / rect.width, (at.y - rect.top) / rect.height];
    },
    { x, y }
  );

test("nothing moves while the pages load", async ({ page }) => {
  await page.addInitScript(() => {
    const store = window as unknown as { shift: number };
    store.shift = 0;
    new PerformanceObserver((list) => {
      for (const entry of list.getEntries()) {
        store.shift += (entry as unknown as { value: number }).value;
      }
    }).observe({ buffered: true, type: "layout-shift" });
  });
  await open(page);
  await page.waitForTimeout(800);
  const shift = await page.evaluate(
    () => (window as unknown as { shift: number }).shift
  );
  expect(shift).toBeLessThan(0.01);
});

test("buttons, keys, wheel and double click zoom", async ({ page }) => {
  await open(page);
  await page.getByRole("button", { name: "Zoom in" }).click();
  await page.getByRole("button", { name: "Zoom in" }).click();
  await expect(zoomLabel(page)).toHaveText("156%");
  await page.keyboard.press("0");
  await expect(zoomLabel(page)).toHaveText("100%");
  await page.keyboard.press("+");
  await expect(zoomLabel(page)).toHaveText("125%");
  await page.keyboard.press("-");
  await expect(zoomLabel(page)).toHaveText("100%");

  await page.mouse.move(700, 400);
  const before = await pointUnder(page, 700, 400);
  await page.keyboard.down("Control");
  for (let i = 0; i < 4; i++) {
    await page.mouse.wheel(0, -100);
  }
  await page.keyboard.up("Control");
  await expect(zoomLabel(page)).not.toHaveText("100%");
  await page.waitForTimeout(400);
  const after = await pointUnder(page, 700, 400);
  expect(Math.abs(after[0] - before[0])).toBeLessThan(0.01);
  expect(Math.abs(after[1] - before[1])).toBeLessThan(0.01);

  await page.mouse.dblclick(700, 400);
  await expect(zoomLabel(page)).toHaveText("100%");
});

test("a closer look loads sharper tiles", async ({ page }) => {
  await open(page);
  const width = () =>
    shownTiles(page)
      .last()
      .evaluate((image) => {
        const { naturalWidth, width: shown } = image as HTMLImageElement;
        return naturalWidth / shown;
      });
  await page.mouse.dblclick(640, 400);
  await expect(zoomLabel(page)).not.toHaveText("100%");
  // At least one image pixel per screen pixel after the change.
  await expect.poll(width).toBeGreaterThanOrEqual(0.99);
});

test("the page stays sharp until the sharper tiles are there", async ({
  page,
}) => {
  await open(page);
  await box(page).evaluate((e) => {
    e.scrollTop = e.scrollHeight / 2;
  });
  await page.waitForTimeout(1000);
  await page.route("**/projects-jpg/**/*.webp", async (route) => {
    await new Promise((resolve) => setTimeout(resolve, 500));
    await route.continue();
  });
  // Every frame: is there a finished tile in the middle of the window?
  await page.evaluate(() => {
    const store = window as unknown as { blurred: number; frames: number };
    store.blurred = 0;
    store.frames = 0;
    const [x, y] = [innerWidth / 2, innerHeight / 2];
    const look = () => {
      const isSharp = [
        ...document.querySelectorAll('.sheet-image[data-shown][src*="-"]'),
      ].some((image) => {
        const r = image.getBoundingClientRect();
        const isThere =
          r.left <= x && r.right >= x && r.top <= y && r.bottom >= y;
        return isThere && getComputedStyle(image).opacity === "1";
      });
      store.frames += 1;
      store.blurred += isSharp ? 0 : 1;
      requestAnimationFrame(look);
    };
    look();
  });
  for (let i = 0; i < 4; i++) {
    await page.getByRole("button", { name: "Zoom in" }).click();
  }
  await page.waitForTimeout(2500);
  const result = await page.evaluate(() => {
    const { blurred, frames } = window as unknown as Record<string, number>;
    return { blurred, frames };
  });
  expect(result.frames).toBeGreaterThan(30);
  expect(result.blurred).toBe(0);
});

test("dragging moves the enlarged page", async ({ page }) => {
  await open(page);
  await page.mouse.dblclick(640, 400);
  await page.waitForTimeout(400);
  const read = () => box(page).evaluate((e) => [e.scrollLeft, e.scrollTop]);
  const [left, top] = await read();
  await page.mouse.move(640, 400);
  await page.mouse.down();
  await page.mouse.move(540, 300, { steps: 5 });
  await page.mouse.up();
  const [newLeft, newTop] = await read();
  expect(newLeft - left).toBeCloseTo(100, -1);
  expect(newTop - top).toBeCloseTo(100, -1);
});

test("arrow keys scroll, escape leads back", async ({ page }) => {
  await open(page);
  await page.keyboard.press("End");
  await expect
    .poll(() => box(page).evaluate((e) => e.scrollTop))
    .toBeGreaterThan(500);
  await page.getByRole("button", { name: "Back to top" }).first().click();
  await expect.poll(() => box(page).evaluate((e) => e.scrollTop)).toBe(0);
  await page.keyboard.press("Escape");
  await expect(page).toHaveURL(/#projects/);
});

test("a tile that fails once is loaded again", async ({ page }) => {
  let failures = 0;
  await page.route("**/projects-jpg/**/*-0-0.webp", (route) => {
    failures += 1;
    return failures === 1 ? route.abort() : route.fallback();
  });
  await page.goto("/projects/Alpha");
  await expect(shownTiles(page).first()).toBeVisible();
  await expect
    .poll(() => page.locator('.sheet-image[data-shown][src*="-0-0"]').count())
    .toBeGreaterThan(0);
  expect(failures).toBeGreaterThan(1);
});

test.describe("phone", () => {
  const { defaultBrowserType: _browser, ...pixel } = devices["Pixel 7"];
  test.use(pixel);

  test("two fingers zoom around the spot between them", async ({ page }) => {
    await open(page);
    const cdp = await page.context().newCDPSession(page);
    const touch = (type: string, points: { x: number; y: number }[]) =>
      cdp.send("Input.dispatchTouchEvent", {
        type: type as "touchStart",
        touchPoints: points,
      });
    const before = await pointUnder(page, 200, 400);
    const fingers = (distance: number) => [
      { x: 200 - distance, y: 400 },
      { x: 200 + distance, y: 400 },
    ];
    await touch("touchStart", fingers(40));
    for (let i = 1; i <= 10; i++) {
      await touch("touchMove", fingers(40 + i * 8));
      await page.waitForTimeout(16);
    }
    await touch("touchEnd", []);
    await page.waitForTimeout(500);
    await expect(zoomLabel(page)).not.toHaveText("100%");
    const after = await pointUnder(page, 200, 400);
    expect(Math.abs(after[0] - before[0])).toBeLessThan(0.02);
    expect(Math.abs(after[1] - before[1])).toBeLessThan(0.02);
  });
});
