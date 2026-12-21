const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { createRequire } = require("node:module");
const req = createRequire(path.resolve(__dirname, "../mcp/package.json"));
const { PNG } = req("pngjs");
const { searchGuides, readReference } = require("../mcp/reference-tools.cjs");

test("glass guidance identifies blur and displacement", () => {
  const names = searchGuides("glass refraction").map(row => row.name);
  assert(names.includes("Gaussian Blur"));
  assert(names.includes("Displacement Map"));
  assert.equal(searchGuides("unrecognizedxyz").length, 0);
});

test("reference returns a verified PNG and rejects invalid paths and data", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(), "motion-reference-"));
  try {
    const file = path.join(dir, "sample.png");
    const image = new PNG({width:2,height:2});
    await fs.writeFile(file, PNG.sync.write(image));
    const result = await readReference(file);
    assert.equal(result.mimeType, "image/png");
    assert.equal(result.sha256.length, 64);
    await assert.rejects(readReference("sample.png"));
    await fs.writeFile(file, "bad");
    await assert.rejects(readReference(file));
  } finally { await fs.rm(dir, {recursive:true,force:true}); }
});
