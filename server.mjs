import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8787;
const MIME = { ".html": "text/html; charset=utf-8", ".css": "text/css; charset=utf-8", ".js": "text/javascript; charset=utf-8", ".json": "application/json; charset=utf-8", ".md": "text/markdown; charset=utf-8", ".svg": "image/svg+xml", ".png": "image/png" };
const PUBLIC_FILES = new Set(["/index.html", "/styles.css", "/record.css", "/app.js", "/audio-analysis.js", "/research/COMPETITIVE_RESEARCH.md"]);

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";
  if (!PUBLIC_FILES.has(urlPath)) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
  const filePath = path.resolve(__dirname, `.${urlPath}`);
  if (!filePath.startsWith(__dirname + path.sep) && filePath !== __dirname) {
    res.writeHead(403); res.end("Forbidden"); return;
  }
  fs.readFile(filePath, (error, data) => {
    if (error) { res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" }); res.end("Not found"); return; }
    res.writeHead(200, { "Content-Type": MIME[path.extname(filePath).toLowerCase()] || "application/octet-stream", "X-Content-Type-Options": "nosniff", "Referrer-Policy": "strict-origin-when-cross-origin" });
    res.end(req.method === "HEAD" ? undefined : data);
  });
}

http.createServer((req, res) => {
  if (req.method === "GET" || req.method === "HEAD") serveStatic(req, res);
  else { res.writeHead(405, { Allow: "GET, HEAD" }); res.end("Method not allowed"); }
}).listen(PORT, "0.0.0.0", () => console.log(`Speak AI web running at http://127.0.0.1:${PORT}`));
