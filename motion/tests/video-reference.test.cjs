const test = require("node:test");
const assert = require("node:assert/strict");




const { validateUrl, sampleTimes, analyzePixels } = require("../mcp/video-reference.cjs");

test("accepts direct video links and rejects unsafe or unsupported URLs", () => {
  assert.equal(validateUrl("https://youtu.be/abc123"), "https://youtu.be/abc123");
  assert.doesNotThrow(() => validateUrl("https://www.youtube.com/watch?v=abc123"));
  assert.doesNotThrow(() => validateUrl("https://vimeo.com/123456"));
  for (const url of ["http://localhost/a", "https://youtube.com.evil.test/watch?v=x",
    "https://user@youtube.com/watch?v=x", "https://www.youtube.com/playlist?list=x",
    "file:///tmp/video.mp4"]) assert.throws(() => validateUrl(url));
});

test("samples cuts and spans the duration", () => {
  const times = sampleTimes(30, [4, 12], 12);
  assert.equal(times.length, 12);
  assert.ok(times.includes(4.15) && times.includes(12.15));
  assert.ok(times.at(-1) > 25);
  assert.throws(() => sampleTimes(Infinity));
});

test("reports approximate palette and changes between frames", () => {
  const bytes = Buffer.alloc(32 * 18 * 3 * 2);
  bytes.fill(255, 32 * 18 * 3);
  const metrics = analyzePixels(bytes);
  assert.equal(metrics.palette.length, 2);
  assert.equal(metrics.motion[0].change, 1);
  assert.equal(metrics.motion[0].time, 0.5);
});
