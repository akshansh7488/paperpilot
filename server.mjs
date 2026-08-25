import http from "http";
import fs from "fs";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const PORT = Number(process.env.PORT) || 8787;

const MIME = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".ico": "image/x-icon",
  ".svg": "image/svg+xml",
  ".png": "image/png"
};

function corsHeaders(extra = {}) {
  return {
    "Access-Control-Allow-Origin": "*",
    "Access-Control-Allow-Methods": "GET, POST, OPTIONS",
    "Access-Control-Allow-Headers": "Content-Type, Authorization, X-Upstream-Base, HTTP-Referer, X-Title",
    "Access-Control-Allow-Private-Network": "true",
    ...extra
  };
}

function readBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

async function handleProxy(req, res) {
  const upstreamBase = req.headers["x-upstream-base"];
  if (!upstreamBase) {
    res.writeHead(400, corsHeaders({ "Content-Type": "application/json" }));
    res.end(JSON.stringify({ error: { message: "Missing X-Upstream-Base header" } }));
    return;
  }

  const targetPath = req.url.replace(/^\/proxy/, "") || "/chat/completions";
  const base = String(upstreamBase).replace(/\/$/, "");
  const path = targetPath.startsWith("/") ? targetPath : `/${targetPath}`;
  const targetUrl = `${base}${path}`;
  const body = await readBody(req);

  const forwardHeaders = {
    "Content-Type": "application/json"
  };

  if (req.headers.authorization) forwardHeaders.Authorization = req.headers.authorization;
  if (req.headers["http-referer"]) forwardHeaders["HTTP-Referer"] = req.headers["http-referer"];
  if (req.headers["x-title"]) forwardHeaders["X-Title"] = req.headers["x-title"];

  try {
    const upstream = await fetch(targetUrl, {
      method: "POST",
      headers: forwardHeaders,
      body,
      signal: AbortSignal.timeout(60000)
    });

    const text = await upstream.text();
    console.log(`[Proxy] -> ${targetUrl} [${upstream.status}]`);
    res.writeHead(upstream.status, corsHeaders({ "Content-Type": upstream.headers.get("content-type") || "application/json" }));
    res.end(text);
  } catch (error) {
    console.error("Proxy upstream error:", targetUrl, error.message);
    res.writeHead(502, corsHeaders({ "Content-Type": "application/json" }));
    res.end(JSON.stringify({
      error: {
        message: `Proxy could not reach ${upstreamBase}. Check your internet and API base URL. (${error.message})`
      }
    }));
  }
}

function serveStatic(req, res) {
  let urlPath = decodeURIComponent(req.url.split("?")[0]);
  if (urlPath === "/") urlPath = "/index.html";

  const filePath = path.join(__dirname, urlPath);

  if (!filePath.startsWith(__dirname)) {
    res.writeHead(403, corsHeaders());
    res.end("Forbidden");
    return;
  }

  fs.readFile(filePath, (error, data) => {
    if (error) {
      res.writeHead(404, corsHeaders());
      res.end("Not found");
      return;
    }

    const ext = path.extname(filePath).toLowerCase();
    res.writeHead(200, corsHeaders({ "Content-Type": MIME[ext] || "application/octet-stream" }));
    res.end(data);
  });
}

const server = http.createServer(async (req, res) => {
  if (req.method === "OPTIONS") {
    res.writeHead(204, corsHeaders());
    res.end();
    return;
  }

  if (req.method === "POST" && req.url.startsWith("/proxy/")) {
    await handleProxy(req, res);
    return;
  }

  if (req.method === "GET") {
    serveStatic(req, res);
    return;
  }

  res.writeHead(405, corsHeaders());
  res.end("Method not allowed");
});

server.listen(PORT, "0.0.0.0", () => {
  console.log(`PaperPilot running at http://127.0.0.1:${PORT} and http://localhost:${PORT}`);
  console.log("AI proxy enabled — online API keys route through /proxy/chat/completions");
});
