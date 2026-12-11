import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";

test("the public recording page and its required assets are served", async () => {
  const port = 19000 + Math.floor(Math.random() * 10000);
  const server = spawn(process.execPath, ["server.mjs"], { env: { ...process.env, PORT: String(port) }, stdio: "ignore" });
  try {
    let ready = false;
    for (let attempt = 0; attempt < 40; attempt++) {
      try { const response = await fetch(`http://127.0.0.1:${port}/`); ready = response.ok; if (ready) break; } catch { /* server starting */ }
      await new Promise((resolve) => setTimeout(resolve, 50));
    }
    assert.ok(ready, "the web server should start");
    const page = await (await fetch(`http://127.0.0.1:${port}/`)).text();
    assert.match(page, /id="liveRecordButton"/);
    assert.match(page, /href="#record"/);
    assert.match(page, /<script src="audio-analysis.js"><\/script>\s*<script src="app.js"><\/script>/);
    const stylesheet = await fetch(`http://127.0.0.1:${port}/record.css`);
    assert.equal(stylesheet.status, 200);
    assert.match(await stylesheet.text(), /live-record-section/);
    const script = await fetch(`http://127.0.0.1:${port}/app.js`);
    assert.equal(script.status, 200);
    assert.match(await script.text(), /getUserMedia/);
    const analysis = await fetch(`http://127.0.0.1:${port}/audio-analysis.js`);
    assert.equal(analysis.status, 200);
  } finally { server.kill(); }
});
