import { test } from "node:test";
import assert from "node:assert/strict";
import { measureAudio } from "../audio-analysis.js";

const rate = 16000;
function sample(seconds, activeRanges, amplitude = 0.2) {
  return Float32Array.from({ length: seconds * rate }, (_, i) => activeRanges.some(([start, end]) => i / rate >= start && i / rate < end) ? amplitude * Math.sin(2 * Math.PI * 220 * i / rate) : 0);
}

test("measures duration, active sound, and internal pauses", () => {
  const result = measureAudio(sample(12, [[1, 5], [6, 11]]), rate);
  assert.equal(result.duration, 12);
  assert.ok(result.activeSeconds > 8 && result.activeSeconds < 10);
  assert.equal(result.pauses, 1);
  assert.equal(result.quality, "Usable for a basic acoustic summary");
});

test("rejects short, quiet, and empty samples", () => {
  assert.ok(measureAudio(sample(4, [[1, 3]]), rate).issues.length);
  assert.ok(measureAudio(sample(12, [[1, 11]], 0.005), rate).issues.length);
  assert.throws(() => measureAudio(new Float32Array(), rate));
});
