import { mkdir, readFile, rename, writeFile } from "node:fs/promises";
import { join } from "node:path";
import { config } from "../config.js";
import { liquidationEventsForSave, restoreLiquidations } from "../sources/liquidations.js";
import { restoreWhales, whalesForSave } from "../sources/whales.js";

/**
 * Keeps the live liquidation and whale buffers on disk (DATA_DIR/streams.json), so the 24h
 * windows survive a restart or a deploy instead of starting from zero.
 */
const file = () => join(config.dataDir, "streams.json");

export async function loadStreams(): Promise<{ liquidations: number; whales: number }> {
  try {
    const d = JSON.parse(await readFile(file(), "utf8")) as { liquidations?: unknown; whales?: unknown };
    return { liquidations: restoreLiquidations(d.liquidations), whales: restoreWhales(d.whales) };
  } catch {
    return { liquidations: 0, whales: 0 };
  }
}

export async function saveStreams(): Promise<void> {
  await mkdir(config.dataDir, { recursive: true });
  const tmp = `${file()}.${process.pid}.tmp`;
  await writeFile(tmp, JSON.stringify({ savedAt: Date.now(), liquidations: liquidationEventsForSave(), whales: whalesForSave() }));
  await rename(tmp, file());
}

/** Saves every minute; returns a function that saves once more and stops. */
export function keepStreamsSaved(everyMs = 60_000): () => Promise<void> {
  const t = setInterval(() => void saveStreams().catch(() => undefined), everyMs);
  t.unref();
  return async () => {
    clearInterval(t);
    await saveStreams().catch(() => undefined);
  };
}
