import { cp, mkdir, rm } from "fs/promises";
import path from "path";
import { fileURLToPath } from "url";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const dist = path.join(root, "dist");

await rm(dist, { recursive: true, force: true });
await mkdir(path.join(dist, "research"), { recursive: true });
for (const file of ["index.html", "styles.css", "record.css", "app.js", "audio-analysis.js"]) {
  await cp(path.join(root, file), path.join(dist, file));
}
await cp(path.join(root, "research", "COMPETITIVE_RESEARCH.md"), path.join(dist, "research", "COMPETITIVE_RESEARCH.md"));
console.log("Built static site into dist/");
