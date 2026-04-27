#!/usr/bin/env node
/**
 * Zero-dependency static server for the web demo.
 *
 * Why we need a server (and not just file://):
 *   - SpeechRecognition + getUserMedia require a "secure context" — i.e. https
 *     OR http://localhost. file:// is not allowed.
 *
 * Usage:  node scripts/serve-web.js [port]
 *         (npm run web)
 */

const http = require("http");
const fs = require("fs");
const path = require("path");
const { exec } = require("child_process");

const PORT = Number(process.argv[2] || process.env.PORT || 5173);
const ROOT = path.join(__dirname, "..", "web");

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".js":   "application/javascript; charset=utf-8",
  ".css":  "text/css; charset=utf-8",
  ".svg":  "image/svg+xml",
  ".ico":  "image/x-icon",
  ".png":  "image/png",
  ".jpg":  "image/jpeg",
  ".json": "application/json; charset=utf-8",
};

const server = http.createServer((req, res) => {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";

  const filePath = path.join(ROOT, urlPath);
  if (!filePath.startsWith(ROOT)) {
    res.writeHead(403); return res.end("Forbidden");
  }

  fs.readFile(filePath, (err, data) => {
    if (err) {
      res.writeHead(404, { "Content-Type": "text/plain" });
      return res.end("Not found: " + urlPath);
    }
    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, {
      "Content-Type": MIME[ext] || "application/octet-stream",
      "Cache-Control": "no-cache",
    });
    res.end(data);
  });
});

server.listen(PORT, "127.0.0.1", () => {
  const url = `http://localhost:${PORT}/`;
  console.log(`\nAI Communicator web demo running at ${url}`);
  console.log(`Open it in Chrome/Edge for full Web Speech API support.`);
  console.log(`Press Ctrl+C to stop.\n`);

  // Best-effort browser auto-launch (Windows/macOS/Linux).
  const opener = process.platform === "win32"
    ? `start "" "${url}"`
    : process.platform === "darwin"
      ? `open "${url}"`
      : `xdg-open "${url}"`;
  exec(opener, () => {});
});
