import { randomBytes } from "node:crypto";
import { readFile } from "node:fs/promises";
import { adminRoute, HttpError } from "~/server/http";
import { writeFileAtomic } from "~/server/json-store";
import { publicDir } from "~/server/paths";
import { MAX_ICON_BYTES, receiveFile } from "~/server/upload";

/** Scripts in an SVG would run on this domain when it is opened directly. */
const UNSAFE = /<script|<foreignObject|\son\w+\s*=|javascript:|<!ENTITY/i;

export const PUT = adminRoute((request) => {
  const target = publicDir("documents", "icons", "icon.svg");
  return receiveFile(
    request,
    { target, limit: MAX_ICON_BYTES },
    async (path) => {
      const svg = await readFile(path, "utf-8");
      if (!/<svg[\s>]/i.test(svg)) {
        throw new HttpError(415, "Please choose an SVG file");
      }
      if (UNSAFE.test(svg)) {
        throw new HttpError(415, "This SVG contains scripts and was not saved");
      }
      const name = `skill-${randomBytes(6).toString("hex")}.svg`;
      writeFileAtomic(publicDir("documents", "icons", name), svg);
      return { iconPath: `/icons/${name}` };
    }
  );
});
