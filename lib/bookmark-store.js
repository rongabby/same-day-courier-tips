import { mkdir, readFile, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { BlobNotFoundError, BlobPreconditionFailedError, get, put } from "@vercel/blob";
import { applyEvent, emptyCounts, eventField, normalizeCounts } from "./bookmark-logic.js";

const BLOB_PATH = "bookmark-stats.json";

export function blobConfigured(env = process.env) {
  return Boolean(env.BLOB_STORE_ID || env.BLOB_READ_WRITE_TOKEN);
}

function isNotFound(error) {
  return error instanceof BlobNotFoundError || error?.name === "BlobNotFoundError";
}

function isConflict(error) {
  return error instanceof BlobPreconditionFailedError || error?.name === "BlobPreconditionFailedError";
}

async function readFileCounts(filePath) {
  try {
    const text = await readFile(filePath, "utf8");
    return { counts: normalizeCounts(JSON.parse(text)), etag: null };
  } catch (error) {
    if (error && (error.code === "ENOENT" || error.name === "SyntaxError")) {
      return { counts: emptyCounts(), etag: null };
    }
    throw error;
  }
}

async function writeFileCounts(filePath, counts) {
  await mkdir(path.dirname(filePath), { recursive: true });
  await writeFile(filePath, JSON.stringify(counts), "utf8");
}

export function createFileStore(filePath) {
  let chain = Promise.resolve();
  const enqueue = (fn) => {
    const run = chain.then(fn, fn);
    chain = run.then(
      () => undefined,
      () => undefined,
    );
    return run;
  };

  return {
    storage: "file",
    read() {
      return enqueue(() => readFileCounts(filePath));
    },
    record(event) {
      return enqueue(async () => {
        const { counts } = await readFileCounts(filePath);
        const next = applyEvent(counts, event);
        if (!next) {
          const error = new Error("unknown event");
          error.code = "BAD_EVENT";
          throw error;
        }
        await writeFileCounts(filePath, next);
        return { ...next, storage: "file", accepted: true };
      });
    },
  };
}

export function createBlobStore() {
  return {
    storage: "blob",
    async read() {
      try {
        const file = await get(BLOB_PATH, { access: "private", useCache: false });
        if (!file || file.statusCode !== 200 || !file.stream) {
          return { counts: emptyCounts(), etag: null };
        }
        const text = await new Response(file.stream).text();
        let parsed = null;
        try {
          parsed = JSON.parse(text);
        } catch {
          parsed = null;
        }
        return { counts: normalizeCounts(parsed), etag: file.blob?.etag || null };
      } catch (error) {
        if (isNotFound(error)) return { counts: emptyCounts(), etag: null };
        throw error;
      }
    },
    async record(event) {
      const field = eventField(event);
      if (!field) {
        const error = new Error("unknown event");
        error.code = "BAD_EVENT";
        throw error;
      }
      let lastError = null;
      for (let attempt = 0; attempt < 5; attempt += 1) {
        const current = await this.read();
        const next = applyEvent(current.counts, event);
        try {
          await put(BLOB_PATH, JSON.stringify(next), {
            access: "private",
            addRandomSuffix: false,
            allowOverwrite: true,
            contentType: "application/json",
            cacheControlMaxAge: 60,
            ...(current.etag ? { ifMatch: current.etag } : {}),
          });
        } catch (error) {
          if (isNotFound(error) || isConflict(error)) {
            lastError = error;
            continue;
          }
          throw error;
        }
        const confirmed = await this.read();
        if ((confirmed.counts[field] || 0) >= next[field]) {
          return { ...confirmed.counts, storage: "blob", accepted: true };
        }
      }
      const error = lastError || new Error("Could not save the count");
      error.code = "CONFLICT";
      throw error;
    },
  };
}

export function createUnconfiguredStore() {
  return {
    storage: "unconfigured",
    async read() {
      return { counts: emptyCounts(), etag: null };
    },
    async record() {
      const error = new Error("Bookmark counts are not connected on this deployment");
      error.code = "UNCONFIGURED";
      throw error;
    },
  };
}

export function createStore(env = process.env) {
  if (blobConfigured(env)) return createBlobStore();
  if (env.VERCEL) return createUnconfiguredStore();
  const filePath = env.BOOKMARK_STATS_FILE
    ? path.resolve(env.BOOKMARK_STATS_FILE)
    : path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../data/bookmark-stats.json");
  return createFileStore(filePath);
}

export async function readPublicCounts(store) {
  const { counts } = await store.read();
  return { ...counts, storage: store.storage, accepted: store.storage !== "unconfigured" };
}
