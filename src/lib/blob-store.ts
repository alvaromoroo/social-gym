import { getStore as getNetlifyStore } from "@netlify/blobs";
import { promises as fs } from "node:fs";
import path from "node:path";

/**
 * Minimal key/value store used by the coach. In production it is Netlify
 * Blobs. When COACH_LOCAL_STORE_DIR is set (local development and tests only)
 * it falls back to plain JSON files so the flows can be exercised without a
 * Netlify runtime.
 */
export interface KeyValueStore {
  get(key: string, options: { type: "json" }): Promise<unknown>;
  get(key: string, options: { type: "text" }): Promise<string | null>;
  set(key: string, value: string): Promise<void>;
  setJSON(key: string, value: unknown): Promise<void>;
  list(): Promise<{ blobs: Array<{ key: string }> }>;
}

function fileStore(dir: string): KeyValueStore {
  const file = (key: string): string =>
    path.join(dir, `${encodeURIComponent(key)}.json`);
  const read = async (key: string): Promise<string | null> => {
    try {
      return await fs.readFile(file(key), "utf8");
    } catch {
      return null;
    }
  };
  const write = async (key: string, value: string): Promise<void> => {
    await fs.mkdir(dir, { recursive: true });
    await fs.writeFile(file(key), value, "utf8");
  };
  return {
    get: (async (key: string, options: { type: "json" | "text" }) => {
      const raw = await read(key);
      if (raw === null) return null;
      return options.type === "json" ? (JSON.parse(raw) as unknown) : raw;
    }) as KeyValueStore["get"],
    set: (key, value) => write(key, value),
    setJSON: (key, value) => write(key, JSON.stringify(value)),
    list: async () => {
      try {
        const names = await fs.readdir(dir);
        return {
          blobs: names
            .filter((n) => n.endsWith(".json"))
            .map((n) => ({ key: decodeURIComponent(n.slice(0, -5)) })),
        };
      } catch {
        return { blobs: [] };
      }
    },
  };
}

export function getStore(name: string): KeyValueStore {
  const localDir = process.env.COACH_LOCAL_STORE_DIR ?? "";
  if (localDir !== "") return fileStore(path.join(localDir, name));
  return getNetlifyStore(name) as unknown as KeyValueStore;
}
