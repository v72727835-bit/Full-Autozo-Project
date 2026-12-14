import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "../config.js";

/** Tiny JSON file store for "what changed since last check" snapshots. */
function file() {
  return join(config.dataDir, "snapshots.json");
}

async function readAll(): Promise<Record<string, unknown>> {
  try {
    return JSON.parse(await readFile(file(), "utf8"));
  } catch {
    return {};
  }
}

export async function loadSnapshot<T>(key: string): Promise<T | null> {
  return ((await readAll())[key] as T) ?? null;
}

export async function saveSnapshot(key: string, value: unknown): Promise<void> {
  await mkdir(config.dataDir, { recursive: true });
  const all = await readAll();
  all[key] = value;
  const tmp = `${file()}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify(all));
  await rename(tmp, file());
}
