import type { ChildProcess } from "node:child_process";
import { spawn } from "node:child_process";
import { createHash } from "node:crypto";
import { createReadStream, existsSync } from "node:fs";
import { join } from "node:path";
import type { ConversionState } from "~/lib/projects";
import { prepareCards } from "./covers";
import { publicDir } from "./paths";
import { imageFolder, pdfFile, projectKeys } from "./project-files";
import { cleanUp, readManifest } from "./projects";

/** Has to match FORMAT_VERSION in scripts/convert-pdf.py. */
const FORMAT_VERSION = 1;
const EXIT_GRACE_MS = 1000;

interface Queue {
  running: { key: string; stop: () => void } | null;
  states: Map<string, ConversionState>;
  waiting: string[];
}

/**
 * One queue per process. It lives on globalThis because Next.js may load this
 * module once per route bundle.
 */
const store = globalThis as typeof globalThis & { __pdfQueue?: Queue };
store.__pdfQueue ??= { waiting: [], running: null, states: new Map() };
const queue = store.__pdfQueue;

export function conversionState(key: string): ConversionState {
  const manifest = readManifest(key);
  const isReady = manifest && !manifest.draft;
  return queue.states.get(key) ?? { state: isReady ? "ready" : "queued" };
}

/** Converts a PDF in the background. A newer file replaces a running job. */
export function enqueue(key: string): void {
  if (queue.running?.key === key) {
    queue.running.stop();
  }
  queue.waiting = queue.waiting.filter((k) => k !== key);
  queue.waiting.push(key);
  queue.states.set(key, { state: "queued" });
  runNext();
}

export function cancel(key: string): void {
  queue.waiting = queue.waiting.filter((k) => k !== key);
  if (queue.running?.key === key) {
    queue.running.stop();
  }
  queue.states.delete(key);
}

/** Ends the script together with its workers, which are a group of their own. */
function killAll(child: ChildProcess): void {
  try {
    process.kill(-(child.pid as number), "SIGKILL");
  } catch {
    child.kill("SIGKILL");
  }
}

function runNext(): void {
  const key = queue.running ? undefined : queue.waiting.shift();
  if (!key) {
    return;
  }
  let stopped = false;
  const child = spawn(
    "python3",
    [
      join(/*turbopackIgnore: true*/ process.cwd(), "scripts/convert-pdf.py"),
      pdfFile(key),
      publicDir("projects-jpg"),
      imageFolder(key),
    ],
    {
      detached: process.platform !== "win32",
      stdio: ["ignore", "pipe", "pipe"],
    }
  );
  queue.running = {
    key,
    stop: () => {
      stopped = true;
      killAll(child);
    },
  };
  queue.states.set(key, {
    state: "converting",
    done: 0,
    total: 0,
    isVisible: false,
  });

  let message = "";
  let errorOutput = "";
  let rest = "";
  child.stdout.on("data", (chunk: Buffer) => {
    const lines = (rest + chunk.toString()).split("\n");
    rest = lines.pop() ?? "";
    for (const line of lines) {
      try {
        const data = JSON.parse(line);
        if (data.error) {
          message = data.error;
        } else if (!stopped) {
          const { done, total, visible: isVisible = false } = data;
          queue.states.set(key, {
            state: "converting",
            done,
            total,
            isVisible,
          });
        }
      } catch {
        // not a progress line
      }
    }
  });
  child.stderr.on("data", (chunk: Buffer) => {
    errorOutput = (errorOutput + chunk.toString()).slice(-2000);
  });

  let finished = false;
  const finish = (code: number | null) => {
    if (finished) {
      return;
    }
    finished = true;
    queue.running = null;
    if (!stopped) {
      if (code === 0) {
        queue.states.set(key, { state: "ready" });
      } else {
        console.error(`Conversion of "${key}" failed:`, message, errorOutput);
        queue.states.set(key, {
          state: "error",
          message: message || "The PDF could not be converted",
        });
      }
    }
    runNext();
  };
  child.on("error", (error) => {
    message = String(error);
    finish(1);
  });
  child.on("close", finish);
  // "close" waits for everybody who holds the output, even a stray worker.
  child.on("exit", (code) => setTimeout(finish, EXIT_GRACE_MS, code));
}

function fileHash(path: string): Promise<string> {
  return new Promise((resolve, reject) => {
    const hash = createHash("sha256");
    createReadStream(path)
      .on("data", (chunk) => hash.update(chunk))
      .on("end", () => resolve(hash.digest("hex")))
      .on("error", reject);
  });
}

/**
 * Runs once when the server starts: finishes conversions a restart interrupted
 * and converts PDFs that so far only have images of the previous version.
 */
export async function catchUp(): Promise<void> {
  cleanUp();
  for (const key of projectKeys()) {
    const path = pdfFile(key);
    const manifest = readManifest(key);
    const isCurrent =
      manifest?.format === FORMAT_VERSION &&
      !manifest.draft &&
      manifest.source === (await fileHash(path));
    if (!isCurrent && existsSync(path)) {
      enqueue(key);
    }
  }
  await prepareCards();
}
