import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import handler from "../api/bookmark-stats.js";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const types = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".webp": "image/webp",
  ".xml": "application/xml",
  ".txt": "text/plain; charset=utf-8",
  ".json": "application/json; charset=utf-8",
};

function isBlocked(file) {
  const relative = path.relative(root, file);
  return (
    relative.startsWith("..") ||
    relative.startsWith("node_modules") ||
    relative.startsWith(".git") ||
    relative.startsWith("data") ||
    path.isAbsolute(relative)
  );
}

async function readStatic(pathname) {
  const candidates = pathname.endsWith("/")
    ? [pathname + "index.html"]
    : [pathname, pathname + "/index.html"];
  for (const candidate of candidates) {
    const file = path.resolve(root, `.${candidate}`);
    if (isBlocked(file)) continue;
    try {
      return { file, body: await readFile(file) };
    } catch {
      // Try the next candidate, including directory/index.html for a clean URL.
    }
  }
  return null;
}

const server = createServer(async (req, res) => {
  const url = new URL(req.url || "/", "http://127.0.0.1");
  if (url.pathname === "/api/bookmark-stats") {
    await handler(req, res);
    return;
  }

  let pathname = "/";
  try {
    pathname = decodeURIComponent(url.pathname);
  } catch {
    res.statusCode = 400;
    res.end("Bad request");
    return;
  }

  const found = await readStatic(pathname);
  if (!found) {
    res.statusCode = 404;
    res.end("Not found");
    return;
  }
  res.setHeader("content-type", types[path.extname(found.file)] || "application/octet-stream");
  res.end(found.body);
});

const port = Number(process.env.PORT || 4173);
server.listen(port, "127.0.0.1", () => {
  console.log(`http://127.0.0.1:${port}`);
});
