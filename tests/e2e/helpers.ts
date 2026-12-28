import type { APIRequestContext, Page } from "@playwright/test";
import { expect } from "@playwright/test";

/** A real, small PDF: one coloured page per number, with a line of text. */
export function makePdf(name: string, pages = 1, [width, height] = [800, 500]) {
  const objects: string[] = [];
  const kids = Array.from({ length: pages }, (_, i) => `${4 + i * 2} 0 R`);
  objects.push("<< /Type /Catalog /Pages 2 0 R >>");
  objects.push(`<< /Type /Pages /Kids [${kids.join(" ")}] /Count ${pages} >>`);
  objects.push("<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>");
  for (let i = 0; i < pages; i++) {
    const shade = (0.3 + (0.6 * (i + 1)) / pages).toFixed(2);
    const stream = `${shade} 0.5 0.9 rg 0 0 ${width} ${height} re f 0 g BT /F1 48 Tf 60 ${height / 2} Td (${name} ${i + 1}) Tj ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 ${width} ${height}] /Resources << /Font << /F1 3 0 R >> >> /Contents ${5 + i * 2} 0 R >>`
    );
    objects.push(
      `<< /Length ${stream.length} >>\nstream\n${stream}\nendstream`
    );
  }
  let body = "%PDF-1.4\n";
  const offsets = objects.map((object, i) => {
    const offset = body.length;
    body += `${i + 1} 0 obj\n${object}\nendobj\n`;
    return offset;
  });
  const start = body.length;
  body += `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  body += offsets
    .map((offset) => `${String(offset).padStart(10, "0")} 00000 n \n`)
    .join("");
  body += `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${start}\n%%EOF\n`;
  return Buffer.from(body, "latin1");
}

/** Drops files from "outside the browser" on an element. */
export async function dropFiles(
  page: Page,
  selector: string,
  files: { name: string; type: string; data: Buffer }[]
) {
  const transfer = await page.evaluateHandle(
    (all) => {
      const result = new DataTransfer();
      for (const { name, type, base64 } of all) {
        const bytes = Uint8Array.from(atob(base64), (c) => c.charCodeAt(0));
        result.items.add(new File([bytes], name, { type }));
      }
      return result;
    },
    files.map(({ name, type, data }) => ({
      name,
      type,
      base64: data.toString("base64"),
    }))
  );
  const target = page.locator(selector);
  for (const type of ["dragenter", "dragover", "drop"]) {
    await target.dispatchEvent(type, { dataTransfer: transfer });
  }
}

export const pdf = (name: string, pages = 1, size?: [number, number]) => ({
  name: `${name}.pdf`,
  type: "application/pdf",
  data: makePdf(name, pages, size),
});

export async function openAdmin(page: Page, view = "home") {
  await page.goto(`/admin#${view}`);
  await expect(page.getByTestId("save-status")).toBeVisible();
}

/** Titles or names in a sortable list, top to bottom. */
export const orderOf = (page: Page) =>
  page
    .locator("[data-sortable]")
    .evaluateAll((all) =>
      all.map((element) => (element as HTMLElement).dataset.sortable)
    );

interface ProjectState {
  conversion: { state: string };
  key: string;
  title: string;
}
export async function projectsOf(
  request: APIRequestContext
): Promise<ProjectState[]> {
  return (await (await request.get("/api/admin/projects")).json()).projects;
}

/** Puts exactly these projects on the website, in this order. */
export async function resetProjects(
  request: APIRequestContext,
  names: string[]
) {
  const headers = { origin: "http://localhost:3105" };
  for (const { key, title } of await projectsOf(request)) {
    if (!names.includes(key) || title !== key) {
      await request.delete(`/api/admin/projects/${encodeURIComponent(key)}`, {
        headers,
      });
    }
  }
  const existing = (await projectsOf(request)).map((p) => p.key);
  for (const name of names.filter((n) => !existing.includes(n))) {
    const answer = await request.post(
      `/api/admin/projects?name=${encodeURIComponent(name)}.pdf`,
      {
        data: makePdf(name, 3),
        headers: { ...headers, "content-type": "application/pdf" },
      }
    );
    expect(answer.ok(), await answer.text()).toBe(true);
  }
  await request.put("/api/admin/projects/order", {
    data: { keys: names },
    headers,
  });
  await expect
    .poll(
      async () => (await projectsOf(request)).map((p) => p.conversion.state),
      { timeout: 50_000 }
    )
    .toEqual(names.map(() => "ready"));
}

/** Looks at every frame: is there a finished tile in the middle of the window? */
export async function watchSharpness(page: Page) {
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
}

export const readSharpness = (page: Page) =>
  page.evaluate(() => {
    const { blurred, frames } = window as unknown as Record<string, number>;
    return { blurred, frames };
  });
