#!/usr/bin/env node
/**
 * Zero-dependency local dev server for SPLIT THE G.
 * Serves from games/ so ../_vendor/three.module.js resolves identically to GitHub Pages,
 * and redirects / to /split-the-g/.
 */
import { createServer } from "node:http";
import { readFile, stat } from "node:fs/promises";
import os from "node:os";
import path from "node:path";
import { fileURLToPath } from "node:url";

const GAMES_ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..", "..");
const PORT = Number(process.env.PORT || 5174);
const HOST = process.env.HOST || "0.0.0.0";

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".mjs": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".webmanifest": "application/manifest+json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".ico": "image/x-icon"
};

function getLanIp() {
  const nets = os.networkInterfaces();
  for (const list of Object.values(nets)) {
    for (const net of list || []) {
      if (net.family === "IPv4" && !net.internal) return net.address;
    }
  }
  return null;
}

createServer(async (req, res) => {
  const url = new URL(req.url || "/", `http://localhost:${PORT}`);
  if (url.pathname === "/") {
    res.writeHead(302, { Location: "/split-the-g/" });
    return res.end();
  }
  let filePath = path.normalize(path.join(GAMES_ROOT, decodeURIComponent(url.pathname)));
  if (!filePath.startsWith(GAMES_ROOT)) {
    res.writeHead(403);
    return res.end("403");
  }
  try {
    const info = await stat(filePath);
    if (info.isDirectory()) filePath = path.join(filePath, "index.html");
    const body = await readFile(filePath);
    res.writeHead(200, {
      "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream",
      "Cache-Control": "no-store"
    });
    res.end(body);
  } catch {
    res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
    res.end("404");
  }
}).listen(PORT, HOST, () => {
  const lan = getLanIp();
  console.log(`\n  🍀🍺 SPLIT THE G dev server ready:`);
  console.log(`  ➜  Local:   http://localhost:${PORT}/split-the-g/`);
  if (lan) console.log(`  ➜  iPhone:  http://${lan}:${PORT}/split-the-g/`);
  console.log(`  Press Ctrl+C to stop.\n`);
});
