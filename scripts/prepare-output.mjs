import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public");
const files = [
  "index.html",
  "site-config.json",
  "reels.js",
  "bookmark-stats.html",
  "directory/index.html",
  "style.css",
  "bookmark.js",
  "bookmark-stats.js",
  "directory.js",
  "robots.txt",
  "sitemap.xml",
  "banner-hero.webp",
  "banner-og.webp",
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of files) {
  const dest = path.join(out, file);
  await mkdir(path.dirname(dest), { recursive: true });
  await cp(path.join(root, file), dest);
}
await cp(path.join(root, "lib"), path.join(out, "lib"), { recursive: true });
