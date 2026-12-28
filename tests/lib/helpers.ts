import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { vi } from "vitest";

const REPO = process.cwd();

export interface Sandbox {
  root: string;
  write: (path: string, data?: string | object | Uint8Array) => void;
  read: (path: string) => string;
  json: <T = any>(path: string) => T;
  exists: (path: string) => boolean;
  cleanup: () => void;
}

/**
 * Temporary copy of the content folders. The libraries resolve everything from
 * process.cwd(), so tests never touch the real content.
 */
export function createSandbox({ withRealContent = false } = {}): Sandbox {
  const root = mkdtempSync(join(tmpdir(), "fh-test-"));
  vi.spyOn(process, "cwd").mockReturnValue(root);
  vi.resetModules();

  const write: Sandbox["write"] = (path, data = "x") => {
    const full = join(root, path);
    mkdirSync(dirname(full), { recursive: true });
    const isRaw = typeof data === "string" || data instanceof Uint8Array;
    writeFileSync(full, isRaw ? data : JSON.stringify(data));
  };

  if (withRealContent) {
    for (const name of [
      "content",
      "projects-metadata",
      "projects-order",
      "portfolio-order",
    ]) {
      const file = `src/content/data/${name}.json`;
      if (existsSync(join(REPO, file))) {
        mkdirSync(join(root, dirname(file)), { recursive: true });
        cpSync(join(REPO, file), join(root, file));
      }
    }
  }

  return {
    root,
    write,
    read: (path) => readFileSync(join(root, path), "utf-8"),
    json: (path) => JSON.parse(readFileSync(join(root, path), "utf-8")),
    exists: (path) => existsSync(join(root, path)),
    cleanup: () => {
      vi.restoreAllMocks();
      rmSync(root, { recursive: true, force: true });
    },
  };
}
