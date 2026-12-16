import { cp, mkdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const out = path.join(root, "public");
const files = [
  "index.html",
  "bookmark-stats.html",
  "style.css",
  "bookmark.js",
  "bookmark-stats.js",
  "robots.txt",
  "sitemap.xml",
  "banner-hero.webp",
  "banner-og.webp",
];

await rm(out, { recursive: true, force: true });
await mkdir(out, { recursive: true });
for (const file of files) {
  await cp(path.join(root, file), path.join(out, file));
}
await cp(path.join(root, "lib"), path.join(out, "lib"), { recursive: true });
