import type { Page } from "@playwright/test";
import { devices, expect, test } from "@playwright/test";
import { openAdmin, orderOf, resetProjects } from "../helpers";

const ABC = ["Alpha", "Beta", "Gamma"];

test.beforeEach(({ request }) => resetProjects(request, ABC));

const handle = (page: Page, name: string) =>
  page.getByRole("button", { name: `Move ${name}`, exact: true });

async function dragWithMouse(page: Page, from: string, to: string) {
  const start = await handle(page, from).boundingBox();
  const end = await handle(page, to).boundingBox();
  if (!(start && end)) {
    throw new Error("Handle is not visible");
  }
  await page.mouse.move(start.x + 10, start.y + start.height / 2);
  await page.mouse.down();
  await page.mouse.move(end.x + 10, end.y + end.height / 2, { steps: 12 });
  await page.mouse.up();
}

async function expectSaved(page: Page, order: string[]) {
  await expect.poll(() => orderOf(page)).toEqual(order);
  await expect(page.getByTestId("save-status")).toHaveText(
    "All changes are live"
  );
}

test("mouse: ten moves in a row, all still there after a reload", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  const expected = [...ABC];
  for (let round = 0; round < 10; round++) {
    const [first, , last] = expected;
    // Down and up in turn, without waiting for the server in between.
    if (round % 2 === 0) {
      await dragWithMouse(page, first, last);
      expected.push(...expected.splice(0, 1));
    } else {
      await dragWithMouse(page, last, expected[1]);
      expected.splice(1, 0, ...expected.splice(2, 1));
    }
    await expect.poll(() => orderOf(page)).toEqual(expected);
    // The drop animation of the library has to finish first.
    await page.waitForTimeout(300);
  }
  await expectSaved(page, expected);
  await page.reload();
  await expect.poll(() => orderOf(page)).toEqual(expected);
  await page.goto("/");
  const cards = await page.locator("#projects h3").allTextContents();
  expect(cards.map((text) => text.trim())).toEqual(expected);
});

test("keyboard: pick up, move, drop, and escape cancels", async ({ page }) => {
  await openAdmin(page, "projects");
  await handle(page, "Alpha").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowDown");
  await page.waitForTimeout(300);
  await page.keyboard.press("Space");
  await expectSaved(page, ["Beta", "Alpha", "Gamma"]);
  await page.waitForTimeout(300);
  await handle(page, "Gamma").focus();
  await page.keyboard.press("Space");
  await page.waitForTimeout(100);
  await page.keyboard.press("ArrowUp");
  await page.waitForTimeout(300);
  await page.keyboard.press("Escape");
  await expectSaved(page, ["Beta", "Alpha", "Gamma"]);
});

test("menu: move up and down without dragging", async ({ page }) => {
  await openAdmin(page, "projects");
  await page.getByRole("button", { name: "More actions for Gamma" }).click();
  await page.getByRole("menuitem", { name: "Move up" }).click();
  await expectSaved(page, ["Alpha", "Gamma", "Beta"]);
});

test("the order jumps back when saving fails, and can be repeated", async ({
  page,
}) => {
  await openAdmin(page, "projects");
  await page.route("**/projects/order", (route) => route.abort());
  await dragWithMouse(page, "Alpha", "Gamma");
  await expect(page.getByText("The new order was not saved")).toBeVisible();
  await expect.poll(() => orderOf(page)).toEqual(ABC);
  await page.unrouteAll();
  await page.getByRole("button", { name: "Try again" }).click();
  await expectSaved(page, ["Beta", "Gamma", "Alpha"]);
});

test("skills and experience are sorted the same way", async ({ page }) => {
  for (const view of ["about", "experience"]) {
    await openAdmin(page, view);
    await expect(page.locator("[data-sortable]").first()).toBeVisible();
    const [first, second, ...rest] = (await orderOf(page)) as string[];
    await dragWithMouse(page, first, second);
    await expectSaved(page, [second, first, ...rest]);
    await page.reload();
    await expect.poll(() => orderOf(page)).toEqual([second, first, ...rest]);
    await dragWithMouse(page, second, first);
    await expectSaved(page, [first, second, ...rest]);
  }
});

test.describe("touch", () => {
  const { defaultBrowserType: _browser, ...pixel } = devices["Pixel 7"];
  test.use(pixel);

  test("the handle drags, the rest of the list scrolls", async ({ page }) => {
    await openAdmin(page, "projects");
    const cdp = await page.context().newCDPSession(page);
    const swipe = async (x: number, y: number, distance: number) => {
      const touch = (type: string, at?: number) =>
        cdp.send("Input.dispatchTouchEvent", {
          type: type as "touchStart",
          touchPoints: at === undefined ? [] : [{ x, y: at }],
        });
      await touch("touchStart", y);
      for (let i = 1; i <= 15; i++) {
        await touch("touchMove", y + (distance * i) / 15);
        await page.waitForTimeout(16);
      }
      await touch("touchEnd");
      await page.waitForTimeout(400);
    };
    await handle(page, "Alpha").scrollIntoViewIfNeeded();
    const start = await handle(page, "Alpha").boundingBox();
    const end = await handle(page, "Gamma").boundingBox();
    if (!(start && end)) {
      throw new Error("Handle is not visible");
    }
    const middle = start.y + start.height / 2;
    await swipe(start.x + 15, middle, end.y - start.y);
    await expectSaved(page, ["Beta", "Gamma", "Alpha"]);

    const before = await page.evaluate(() => scrollY);
    await swipe(start.x + 200, middle, -150);
    expect(await page.evaluate(() => scrollY)).toBeGreaterThan(before);
    await expectSaved(page, ["Beta", "Gamma", "Alpha"]);
  });
});
