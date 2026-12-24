import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";
import {
  createReelShow,
  embedUrl,
  normalizeConfig,
  parseYouTubeId,
  reelView,
  shortsWatchUrl,
} from "../lib/reels-config.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");

const shorts = [
  ["F5QK1bT73v4", "How to Verify a Courier Before You Hand Over Your Package"],
  ["sJR7_-pQhQI", "3 Things You Should Always Include With Your Package"],
  ["PRfPLzH533U", "How to Schedule a Same-Day Pickup That Actually Happens"],
  ["PK-L9VwI4QI", "How to Wrap Fragile Items for Same-Day Delivery"],
  ["XLZN1vn18Xo", "A Day in the Life of a Same-Day Courier"],
  ["HjOvdoBSKVs", "How Same-Day Delivery Pricing Works"],
  ["PkBWyXSxNjM", "How to Track Your Courier in Real Time"],
  ["do7cVSSWAXI", "5 Signs Your Business Needs a Same-Day Courier"],
  ["-zFQkpclC9E", "The 1 Question to Ask Before Booking Any Courier"],
  ["FM01wgg0p80", "What Happens When a Same-Day Delivery Runs Late?"],
  ["hStx_SiHB3s", "3 Ways Same-Day Delivery Can Save Your Business Money"],
  ["fXUO61j9O6w", "Behind the Scenes: A Rush Medical Delivery"],
  ["36LmVZysxBc", "How to Choose a Same-Day Courier (Without Regretting It)"],
  ["XN9-lAaRJpw", "What Can Be Delivered Same-Day? (You'd Be Surprised)"],
  ["F04Yd51V0eU", "5 Mistakes That Slow Down Your Same-Day Delivery"],
  ["FuMidYchCQQ", "Courier Services for Small Business in Philadelphia #shorts"],
  ["9xX5YqM-wbI", "Same Day Delivery Courier Service in Philadelphia #shorts"],
];

const previousPageIds = ["9xX5YqM-wbI", "FuMidYchCQQ", "-zFQkpclC9E", "36LmVZysxBc", "F04Yd51V0eU"];

test("YouTube Shorts URLs parse to a video id, including ids that start with a hyphen", () => {
  assert.equal(parseYouTubeId("https://www.youtube.com/shorts/F5QK1bT73v4"), "F5QK1bT73v4");
  assert.equal(parseYouTubeId("https://www.youtube.com/shorts/-zFQkpclC9E?feature=share"), "-zFQkpclC9E");
  assert.equal(parseYouTubeId("https://youtube.com/shorts/sJR7_-pQhQI/"), "sJR7_-pQhQI");
  assert.equal(parseYouTubeId("  https://m.youtube.com/shorts/FuMidYchCQQ  "), "FuMidYchCQQ");
  assert.equal(parseYouTubeId("https://youtu.be/9xX5YqM-wbI"), "9xX5YqM-wbI");
  assert.equal(parseYouTubeId("https://www.youtube.com/watch?v=XN9-lAaRJpw"), "XN9-lAaRJpw");
  assert.equal(parseYouTubeId("https://www.youtube.com/embed/PK-L9VwI4QI"), "PK-L9VwI4QI");
  assert.equal(parseYouTubeId("https://www.youtube-nocookie.com/embed/do7cVSSWAXI"), "do7cVSSWAXI");
  assert.equal(parseYouTubeId("not a url"), null);
  assert.equal(parseYouTubeId(""), null);
  assert.equal(parseYouTubeId(null), null);
  assert.equal(
    embedUrl("-zFQkpclC9E"),
    "https://www.youtube-nocookie.com/embed/-zFQkpclC9E?autoplay=1&rel=0&playsinline=1&enablejsapi=1",
  );
  assert.equal(
    embedUrl("-zFQkpclC9E", "https://same-day-courier-tips.vercel.app"),
    "https://www.youtube-nocookie.com/embed/-zFQkpclC9E?autoplay=1&rel=0&playsinline=1&enablejsapi=1&origin=https%3A%2F%2Fsame-day-courier-tips.vercel.app",
  );
  assert.equal(shortsWatchUrl("-zFQkpclC9E"), "https://www.youtube.com/shorts/-zFQkpclC9E");
});

test("the channel config loads verified Shorts and the directory call to action", async () => {
  const config = normalizeConfig(JSON.parse(await readFile(path.join(root, "site-config.json"), "utf8")));
  assert.equal(config.shorts.length, 23);
  assert.ok(config.shorts.length >= 17, `expected at least 17 Shorts, got ${config.shorts.length}`);
  for (const short of config.shorts) {
    assert.ok(short.id, "short id required");
    assert.ok(short.title && short.title.trim().length > 0, `title required for ${short.id}`);
    assert.equal(short.url, `https://www.youtube.com/shorts/${short.id}`);
  }
  assert.equal(new Set(config.shorts.map((short) => short.id)).size, config.shorts.length);
  for (const id of previousPageIds) {
    assert.ok(config.shorts.some((short) => short.id === id), id);
  }
  assert.equal(config.channelName, "Same Day Delivery – Same-Day Courier Service");
  assert.equal(config.channelUrl, "https://www.youtube.com/@SameDayCourierService");
  assert.equal(config.heroHeading, "Same-Day Delivery Tips");
  assert.equal(config.primaryCta.label, "Browse the independent same-day courier directory");
  assert.equal(config.primaryCta.href, "https://go.18pluscreate.com/courier-directory");
  assert.equal(
    config.disclosure,
    "Initial listings are unpaid; couriers may later sponsor continued placement to help cover promotion and site costs.",
  );
  assert.equal(config.rotationMs, 7500);
  assert.equal(JSON.stringify(config).toLowerCase().includes("rapid"), false);
});

test("a clone can pass bare Shorts URLs, and a bad URL is rejected", () => {
  const config = normalizeConfig({
    shorts: ["https://www.youtube.com/shorts/F5QK1bT73v4?si=abc"],
    rotationMs: 8000,
  });
  assert.equal(config.shorts[0].id, "F5QK1bT73v4");
  assert.equal(config.shorts[0].title, "Short 1");
  assert.equal(config.rotationMs, 8000);
  assert.equal(config.primaryCta.href, "/");

  const fallback = normalizeConfig({ shorts: ["https://www.youtube.com/shorts/F5QK1bT73v4"], rotationMs: 500 });
  assert.equal(fallback.rotationMs, 7500);
  const unsafe = normalizeConfig({
    shorts: ["https://www.youtube.com/shorts/F5QK1bT73v4"],
    primaryCta: { href: "javascript:alert(1)", label: "Go" },
  });
  assert.equal(unsafe.primaryCta.href, "/");
  assert.throws(
    () => normalizeConfig({ shorts: ["https://example.com/not-a-short"] }),
    /YouTube Shorts URL/,
  );
});

test("rotation pauses for playback, controls, hover, focus, a hidden tab, and reduced motion", () => {
  const held = createReelShow({ count: 17, reducedMotion: true });
  assert.equal(held.tick(), false);
  assert.equal(held.isStickyPaused(), true);
  assert.equal(reelView(held, viewConfig()).pauseLabel, "Resume rotation");
  held.togglePause();
  assert.equal(held.isStickyPaused(), false);
  assert.equal(held.tick(), true);

  const show = createReelShow({ count: 17 });
  assert.equal(show.tick(), true);
  assert.equal(show.index, 1);
  show.setPointerPaused(true);
  assert.equal(show.tick(), false);
  assert.equal(show.isStickyPaused(), false);
  show.setPointerPaused(false);
  show.setFocusPaused(true);
  assert.equal(show.tick(), false);
  show.setFocusPaused(false);
  show.setHiddenPaused(true);
  assert.equal(show.tick(), false);
  show.setHiddenPaused(false);

  show.play();
  const playing = reelView(show, viewConfig());
  assert.equal(playing.embed, embedUrl(shorts[show.index][0]));
  assert.equal(show.tick(), false);
  assert.equal(playing.pausePressed, true);

  show.next();
  assert.equal(show.playing, false);
  assert.equal(show.isStickyPaused(), true);
  assert.equal(reelView(show, viewConfig()).embed, "");
  show.togglePause();
  show.select(4);
  assert.equal(show.index, 4);
  assert.equal(show.isStickyPaused(), true);
  show.select(99);
  assert.equal(show.index, 4);
  show.togglePause();
  show.previous();
  assert.equal(show.index, 3);

  const wrap = createReelShow({ count: 17 });
  wrap.select(16);
  wrap.togglePause();
  assert.equal(wrap.tick(), true);
  assert.equal(wrap.index, 0);
  wrap.previous();
  assert.equal(wrap.index, 16);

  show.setReducedMotion(true);
  assert.equal(show.tick(), false);
  show.setReducedMotion(false);
  show.togglePause();
  assert.equal(show.tick(), true);
});

test("advancing with play starts the next Short immediately and wraps the list", () => {
  const show = createReelShow({ count: 17 });
  assert.equal(show.playing, false);
  assert.equal(reelView(show, viewConfig()).embed, "");

  show.advance(1, { play: true });
  assert.equal(show.index, 1);
  assert.equal(show.playing, true);
  assert.equal(show.isStickyPaused(), true);
  assert.equal(reelView(show, viewConfig()).embed, embedUrl(shorts[1][0]));
  assert.equal(show.tick(), false);

  show.advance(-1, { play: true });
  assert.equal(show.index, 0);
  assert.equal(show.playing, true);
  assert.match(reelView(show, viewConfig()).embed, /autoplay=1/);
  assert.match(reelView(show, viewConfig()).embed, /enablejsapi=1/);

  show.select(16);
  show.advance(1, { play: true });
  assert.equal(show.index, 0);
  assert.equal(show.playing, true);
  show.advance(-1, { play: true });
  assert.equal(show.index, 16);
  assert.equal(show.playing, true);
  show.advance(0, { play: true });
  assert.equal(show.index, 16);
});

test("the landing page features the reels player and keeps the directory standards", async () => {
  const html = await readFile(path.join(root, "index.html"), "utf8");
  const css = await readFile(path.join(root, "style.css"), "utf8");
  const script = await readFile(path.join(root, "reels.js"), "utf8");
  const lib = await readFile(path.join(root, "lib/reels-config.js"), "utf8");
  const prep = await readFile(path.join(root, "scripts/prepare-output.mjs"), "utf8");
  const preview = await readFile(path.join(root, "scripts/preview-server.mjs"), "utf8");

  assert.match(html, /id="featured-reels"/);
  assert.match(html, /id="reel-play"/);
  assert.match(html, /id="reel-prev"/);
  assert.match(html, /id="reel-next"/);
  assert.match(html, /id="reel-nav-prev"/);
  assert.match(html, /id="reel-nav-next"/);
  assert.match(html, /aria-label="Previous short"/);
  assert.match(html, /aria-label="Next short"/);
  assert.match(html, /id="reel-pause"/);
  const frame = html.slice(html.indexOf('id="reel-frame"'), html.indexOf('id="reel-progress"'));
  assert.match(frame, /id="reel-nav-prev"/);
  assert.match(frame, /id="reel-nav-next"/);
  assert.ok(frame.indexOf("reel-embed") < frame.indexOf("reel-nav-prev"));
  assert.match(html, /id="reel-picker"/);
  assert.match(html, /id="reel-watch"/);
  assert.match(html, /id="reel-count"/);
  assert.match(html, /src="reels\.js"/);
  assert.match(html, /href="\/directory"/);
  assert.match(html, /id="directory-link"/);
  assert.match(html, /Browse the independent same-day courier directory/);
  assert.match(html, /How to get a delivery moving fast/);
  assert.equal((html.match(/id="bookmark-medallion"/g) || []).length, 1);
  const hero = html.slice(html.indexOf('class="hero-layout"'), html.indexOf("<main"));
  assert.match(hero, /class="hero-stack"/);
  assert.match(hero, /class="hero-bookmark"/);
  assert.match(hero, /id="bookmark-medallion"/);
  assert.match(hero, /Bookmark this page for your next rush delivery/);
  assert.ok(hero.indexOf("bookmark-medallion") < hero.indexOf("featured-reels"));
  assert.match(
    html,
    /Initial listings are unpaid; couriers may later sponsor continued placement to help cover promotion and site costs/,
  );
  assert.doesNotMatch(html, /no paid placements/i);
  assert.equal((html.match(/rapid/gi) || []).length, 0);
  assert.equal((html.match(/youtube-nocookie\.com\/embed\//g) || []).length, 0);
  // Both Directory buttons use the tracked go.18pluscreate.com link; prose links stay on /directory.
  assert.deepEqual(html.match(/https:\/\/go\.18pluscreate\.com\/[a-z0-9-]+/g) || [], [
    "https://go.18pluscreate.com/courier-directory",
    "https://go.18pluscreate.com/courier-directory",
  ]);
  assert.match(html, /<a class="button hero-cta" id="directory-link" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.match(html, /<a class="jump jump-go" href="https:\/\/go\.18pluscreate\.com\/courier-directory">/);
  assert.equal((html.match(/href="\/directory"/g) || []).length, 3);

  assert.match(script, /site-config\.json/);
  assert.match(script, /prefers-reduced-motion/);
  assert.match(script, /pointerenter/);
  assert.match(script, /focusin/);
  assert.match(script, /visibilitychange/);
  assert.match(script, /createReelShow/);
  assert.match(script, /reel-nav-prev/);
  assert.match(script, /reel-nav-next/);
  assert.match(script, /show\.advance\(step, \{ play: true \}\)/);
  assert.match(script, /ArrowRight/);
  assert.match(script, /ArrowLeft/);
  assert.match(lib, /enablejsapi/);
  assert.match(lib, /autoplay: "1"/);
  assert.match(script, /loadVideoById/);
  assert.match(script, /playVideo/);
  assert.match(script, /youtube\.com\/iframe_api/);
  assert.match(script, /autoplay/);
  assert.doesNotMatch(html, /autoplay=1/);
  assert.doesNotMatch(html, /<iframe/i);
  assert.match(css, /\.reel-play,\s*\.reel-nav,\s*\.reel-controls button,\s*\.reel-watch,\s*\.reel-pick \{\s*min-height: 48px;/);
  assert.match(css, /\.reel-nav-prev \{ left: 10px; \}/);
  assert.match(css, /\.reel-nav-next \{ right: 10px; \}/);
  assert.match(css, /\.reel-nav \{[\s\S]*z-index: 4;/);
  assert.match(css, /aspect-ratio:\s*9\s*\/\s*16/);
  assert.match(prep, /site-config\.json/);
  assert.match(prep, /reels\.js/);
  assert.match(preview, /"\.json": "application\/json/);
});

function viewConfig() {
  return normalizeConfig({
    shorts: shorts.map(([id, title]) => ({
      url: `https://www.youtube.com/shorts/${id}`,
      title,
    })),
  });
}
