import { eventField, isAllowedOrigin } from "../lib/bookmark-logic.js";
import { createStore, readPublicCounts } from "../lib/bookmark-store.js";

const MAX_BODY = 1000;

function clientHost(req) {
  const forwarded = req.headers["x-forwarded-host"];
  const raw = Array.isArray(forwarded) ? forwarded[0] : forwarded || req.headers.host || "";
  return String(raw).split(",")[0].trim();
}

function createLimiter() {
  let recentPosts = [];
  return function tooManyPosts(now) {
    recentPosts = recentPosts.filter((stamp) => now - stamp < 60_000);
    if (recentPosts.length >= 120) return true;
    recentPosts.push(now);
    return false;
  };
}

function send(res, status, body) {
  res.statusCode = status;
  res.setHeader("content-type", "application/json; charset=utf-8");
  res.setHeader("cache-control", "no-store");
  res.end(JSON.stringify(body));
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    let size = 0;
    const chunks = [];
    req.on("data", (chunk) => {
      const buf = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
      size += buf.length;
      if (size > MAX_BODY) {
        reject(Object.assign(new Error("too large"), { code: "TOO_LARGE" }));
        req.destroy();
        return;
      }
      chunks.push(buf);
    });
    req.on("end", () => resolve(Buffer.concat(chunks).toString("utf8")));
    req.on("error", reject);
  });
}

export function createHandler(store) {
  const tooManyPosts = createLimiter();
  return async function handler(req, res) {
    const method = req.method || "GET";
    if (method === "GET") {
      try {
        send(res, 200, await readPublicCounts(store));
      } catch (error) {
        console.error("bookmark-stats read failed", error?.name || "Error");
        send(res, 500, { error: "Could not read bookmark counts" });
      }
      return;
    }

    if (method !== "POST") {
      res.setHeader("allow", "GET, POST");
      send(res, 405, { error: "Method not allowed" });
      return;
    }

    if (req.headers["x-sdt-event"] !== "1") {
      send(res, 400, { error: "Missing event header" });
      return;
    }

    const origin = req.headers.origin;
    if (!isAllowedOrigin(typeof origin === "string" ? origin : "", clientHost(req))) {
      send(res, 403, { error: "Origin not allowed" });
      return;
    }

    if (tooManyPosts(Date.now())) {
      send(res, 429, { error: "Too many counts right now" });
      return;
    }

    let payload;
    try {
      payload = JSON.parse(await readBody(req));
    } catch (error) {
      const status = error?.code === "TOO_LARGE" ? 413 : 400;
      send(res, status, { error: "Expected a small JSON event" });
      return;
    }

    const event = payload && typeof payload.event === "string" ? payload.event : "";
    if (!eventField(event)) {
      send(res, 400, { error: "Unknown event" });
      return;
    }

    try {
      send(res, 200, await store.record(event));
    } catch (error) {
      if (error?.code === "UNCONFIGURED") {
        send(res, 503, {
          ...(await readPublicCounts(store).catch(() => ({ storage: "unconfigured", accepted: false }))),
          accepted: false,
          error: "Bookmark counts are not being saved on this deployment",
        });
        return;
      }
      console.error("bookmark-stats write failed", error?.name || "Error");
      send(res, 500, { error: "Could not save the count" });
    }
  };
}

const handler = createHandler(createStore());
export default handler;
