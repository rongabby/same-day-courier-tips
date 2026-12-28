import assert from "node:assert/strict";
import { mkdtemp, readFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { Readable } from "node:stream";
import { fileURLToPath } from "node:url";
import test from "node:test";
import { createHandler } from "../api/bookmark-stats.js";
import {
  RETURN_GAP_MS,
  applyEvent,
  detectBookmarkHelp,
  isAllowedOrigin,
  noteVisit,
} from "../lib/bookmark-logic.js";
import { createFileStore } from "../lib/bookmark-store.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

function mockRes() {
  return {
    statusCode: 0,
    headers: {},
    body: "",
    setHeader(name, value) {
      this.headers[String(name).toLowerCase()] = value;
    },
    end(payload) {
      this.body = payload;
      this.json = JSON.parse(payload);
    },
  };
}

function mockReq({ method = "GET", headers = {}, body = "" } = {}) {
  const stream = Readable.from(body ? [body] : []);
  stream.method = method;
  stream.headers = Object.fromEntries(Object.entries(headers).map(([key, value]) => [key.toLowerCase(), value]));
  return stream;
}

test("desktop, Mac, iPhone, iPad, and Android each get honest bookmark help", () => {
  const windows = detectBookmarkHelp({ userAgent: "Mozilla/5.0 (Windows NT 10.0)", platform: "Win32" });
  assert.equal(windows.id, "desktop");
  assert.equal(windows.seal, "Ctrl+D");
  assert.match(windows.steps, /cannot add the bookmark/i);
  assert.equal(windows.mobile, false);

  const mac = detectBookmarkHelp({
    userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 14_0)",
    userAgentData: { platform: "macOS", mobile: false },
  });
  assert.equal(mac.id, "mac");
  assert.match(mac.steps, /Command and D/);

  const iphone = detectBookmarkHelp({ userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", platform: "iPhone" });
  assert.equal(iphone.id, "ios");
  assert.equal(iphone.mobile, true);
  assert.match(iphone.steps, /Add Bookmark/);

  const ipad = detectBookmarkHelp({ userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15)", platform: "MacIntel", maxTouchPoints: 5 });
  assert.equal(ipad.id, "ios");

  const android = detectBookmarkHelp({ userAgent: "Mozilla/5.0 (Linux; Android 14)", platform: "Linux armv8l" });
  assert.equal(android.id, "android");
  assert.match(android.steps, /star or Bookmark/);
});

test("a return visit is only a later open after 30 minutes", () => {
  const first = noteVisit(null, 1_000);
  assert.equal(first.returned, false);
  assert.equal(first.state.n, 1);

  const refresh = noteVisit(first.state, 1_000 + 5 * 60 * 1000);
  assert.equal(refresh.returned, false);
  assert.equal(refresh.state.n, 1);

  const later = noteVisit(refresh.state, refresh.state.last + RETURN_GAP_MS);
  assert.equal(later.returned, true);
  assert.equal(later.state.n, 2);
  assert.equal(later.state.first, first.state.first);
});

test("counts accept only known events", () => {
  const once = applyEvent(null, "shown", new Date("2026-12-16T00:00:00.000Z"));
  assert.equal(once.shown, 1);
  assert.equal(once.used, 0);
  assert.equal(applyEvent(once, "nope"), null);
  assert.equal(isAllowedOrigin("https://same-day-courier-tips.vercel.app", "same-day-courier-tips.vercel.app"), true);
  assert.equal(isAllowedOrigin("https://example.com", "same-day-courier-tips.vercel.app"), false);
  assert.equal(isAllowedOrigin("", "same-day-courier-tips.vercel.app"), true);
});

test("the count API stores anonymous totals and rejects bad requests", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "bookmark-"));
  const store = createFileStore(path.join(dir, "stats.json"));
  const handler = createHandler(store);

  const created = mockRes();
  await handler(
    mockReq({
      method: "POST",
      headers: { host: "127.0.0.1:4173", origin: "http://127.0.0.1:4173", "x-sdt-event": "1" },
      body: JSON.stringify({ event: "shown" }),
    }),
    created,
  );
  assert.equal(created.statusCode, 200);
  assert.equal(created.json.shown, 1);
  assert.equal(created.json.storage, "file");
  assert.equal(created.json.name, undefined);

  const again = mockRes();
  await handler(
    mockReq({
      method: "POST",
      headers: { host: "127.0.0.1:4173", "x-sdt-event": "1" },
      body: JSON.stringify({ event: "used", email: "person@example.com" }),
    }),
    again,
  );
  assert.equal(again.json.used, 1);
  assert.equal(JSON.stringify(again.json).includes("person@example.com"), false);

  const read = mockRes();
  await handler(mockReq({ method: "GET" }), read);
  assert.equal(read.json.shown, 1);
  assert.equal(read.json.used, 1);
  assert.equal(read.headers["cache-control"], "no-store");

  const foreign = mockRes();
  await handler(
    mockReq({
      method: "POST",
      headers: { host: "127.0.0.1:4173", origin: "https://example.com", "x-sdt-event": "1" },
      body: JSON.stringify({ event: "used" }),
    }),
    foreign,
  );
  assert.equal(foreign.statusCode, 403);

  const missing = mockRes();
  await handler(
    mockReq({
      method: "POST",
      headers: { host: "127.0.0.1:4173", "x-sdt-event": "1" },
      body: JSON.stringify({ event: "purchase" }),
    }),
    missing,
  );
  assert.equal(missing.statusCode, 400);
});

test("parallel counts are not lost", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "bookmark-"));
  const store = createFileStore(path.join(dir, "stats.json"));
  await Promise.all(Array.from({ length: 20 }, () => store.record("used")));
  const { counts } = await store.read();
  assert.equal(counts.used, 20);
});

test("the tips page keeps its content, directory link, and an honest medallion", async () => {
  const html = await readFile(path.join(root, "index.html"), "utf8");
  const css = await readFile(path.join(root, "style.css"), "utf8");
  const script = await readFile(path.join(root, "bookmark.js"), "utf8");
  const stats = await readFile(path.join(root, "bookmark-stats.html"), "utf8");
  const combined = [html, script, stats].join("\n");

  // Both Directory buttons use the tracked go.18pluscreate.com link; prose links stay on /directory.
  assert.deepEqual(html.match(/https:\/\/go\.18pluscreate\.com\/[a-z0-9-]+/g) || [], [
    "https://go.18pluscreate.com/courier-directory",
    "https://go.18pluscreate.com/courier-directory",
  ]);
  assert.match(html, /<a class="button hero-cta" id="directory-link" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.match(html, /<a class="jump jump-go" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.equal((html.match(/href="\/directory"/g) || []).length, 3);
  assert.match(html, /href="\/directory"/);
  assert.match(html, /Order Same-Day Delivery Near You Now/);
  assert.doesNotMatch(html, /Browse the independent same-day courier directory/);
  assert.doesNotMatch(html, /rapid/i);
  assert.doesNotMatch(stats, /\bRapid\b/);
  assert.match(html, /id="directory-link"/);
  assert.match(html, /id="why-directory"/);
  assert.match(html, /If you book with a company I already work with, I may get more work/);
  assert.match(html, /Same-Day Delivery Tips/);
  assert.match(html, /What to have ready when booking/);
  assert.equal((html.match(/youtube-nocookie\.com\/embed\//g) || []).length, 0);
  assert.match(html, /id="featured-reels"/);
  assert.equal((html.match(/id="bookmark-medallion"/g) || []).length, 1);
  assert.equal((html.match(/class="medallion"/g) || []).length, 1);
  const hero = html.slice(html.indexOf('class="hero-band"'), html.indexOf("<main"));
  assert.match(hero, /id="bookmark-medallion"/);
  assert.match(hero, /Bookmark this page for your next rush delivery/);
  assert.match(hero, /id="bookmark-shortcut"/);
  assert.equal(html.slice(html.indexOf("<main")).includes("bookmark-medallion"), false);
  assert.match(html, /cannot add the bookmark for you/);
  assert.match(script, /navigator\.share/);
  assert.match(script, /AddFavorite/);
  assert.match(css, /\.medallion:focus-visible/);
  assert.match(css, /\.medallion\s*\{[^}]*min-height:\s*48px/);
  assert.match(css, /\.medallion\s*\{[^}]*min-width:\s*48px/);
  assert.match(css, /\.medallion-face\s*\{[^}]*width:\s*176px/);
  assert.match(css, /\.medallion-face\s*\{[^}]*height:\s*176px/);
  assert.match(css, /grid-template-areas:\s*"bookmark"\s*"copy"\s*"reel"/);
  assert.match(css, /grid-template-areas:\s*"stack reel"/);
  assert.match(css, /\.hero-stack\s*\{[^}]*display:\s*contents/);
  assert.match(stats, /noindex/);
  assert.doesNotMatch(combined, /bookmarked|don't miss|do not miss|hurry|limited time|last chance|act now/i);

  const urls = [...html.matchAll(/(?:href|src)="(https?:\/\/[^"]+)"/g)].map((match) => new URL(match[1]));
  const hosts = [...new Set(urls.map((url) => url.host))].sort();
  assert.deepEqual(hosts, [
    "go.18pluscreate.com",
    "i.ytimg.com",
    "same-day-courier-tips.vercel.app",
    "www.youtube.com",
  ]);
});
