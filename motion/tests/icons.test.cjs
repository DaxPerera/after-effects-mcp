const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const vm = require("node:vm");
const { pathToShapes, svgToShapes } = require("../mcp/svg-shapes.cjs");
const { collections, searchIcons, getIcon, exportIcon } = require("../mcp/icon-library.cjs");

test("all three catalogs expose source, version and license", () => {
  assert.deepEqual(collections().map((entry) => entry.prefix), ["lucide", "ph", "tabler"]);
  for (const entry of collections()) {
    assert(entry.total > 1000);
    assert(entry.license.spdx && entry.source && entry.packageVersion);
  }
});

test("search covers every catalog, filters and pages", () => {
  const result = searchIcons({ query: "shield check", limit: 50 });
  for (const prefix of ["lucide", "ph", "tabler"]) assert(result.icons.some((icon) => icon.collection === prefix));
  const page = searchIcons({ query: "heart", collection: "ph", offset: 1, limit: 2 });
  const all = searchIcons({ query: "heart", collection: "ph", limit: 50 });
  assert.deepEqual(page.icons, all.icons.slice(1, 3));
  assert.throws(() => searchIcons({ query: "x", collection: "../unknown" }), /Supported/);
});

test("cubic closing seam preserves incoming tangent and removes duplicate endpoint", () => {
  const [shape] = pathToShapes("M0 0 C1 0 2 1 2 2 C1 2 0 1 0 0 Z");
  assert.equal(shape.closed, true);
  assert.deepEqual(shape.vertices, [[0, 0], [2, 2]]);
  assert.deepEqual(shape.inTangents[0], [0, 1]);
  assert.deepEqual(shape.outTangents[0], [1, 0]);
});

test("arcs and quadratic shorthand become finite cubic controls", () => {
  const shapes = pathToShapes("M0 0 Q10 20 20 0 T40 0 M0 0 A10 10 0 0 1 20 0");
  assert.equal(shapes.length, 2);
  assert(Math.abs(shapes[0].outTangents[0][0] - 20 / 3) < 1e-8);
  for (const shape of shapes) assert(shape.vertices.concat(shape.inTangents, shape.outTangents).flat().every(Number.isFinite));
});

test("compound paths keep their fill rule and element order", () => {
  const svg = '<svg viewBox="5 6 24 24"><path fill="currentColor" fill-rule="evenodd" d="M0 0h20v20h-20z M5 5h10v10h-10z"/><path opacity=".2" d="M0 0h5v5z"/></svg>';
  const result = svgToShapes(svg, [1, 0, 0]);
  assert.deepEqual(result.viewBox, [5, 6, 24, 24]);
  assert.equal(result.groups[0].paths.length, 2);
  assert.equal(result.groups[0].fillRule, 2);
  assert.deepEqual(result.groups[0].fill, [1, 0, 0]);
  assert.equal(result.groups[1].opacity, 20);
});

test("unsupported features fail before producing AE geometry", () => {
  for (const body of ['<use href="#icon"/>', '<g transform="scale(2)"><path d="M0 0L2 2"/></g>', '<image href="https://example.com/a.png"/>', '<path filter="url(#f)" d="M0 0L2 2"/>', '<g opacity=".5"><path d="M0 0L2 2"/></g>']) {
    assert.throws(() => svgToShapes('<svg viewBox="0 0 24 24">' + body + '</svg>', [1, 1, 1]), /Unsupported|unsupported/);
  }
  assert.throws(() => svgToShapes('<!DOCTYPE svg><svg viewBox="0 0 24 24"/>', [1, 1, 1]), /declarations/);
});

test("offline retrieval preserves outline strokes, duotone opacity, and full license exports", async () => {
  const folder = await fs.mkdtemp(path.join(os.tmpdir(), "ae-icon-assets-"));
  try {
    for (const id of ["lucide:search", "ph:heart-duotone", "tabler:shield-check"]) {
      const icon = await getIcon(id, "#80ffcc");
      assert(icon.geometry.groups.length > 0);
      const files = await exportIcon(icon, folder);
      assert.equal(await fs.readFile(files.svgPath, "utf8"), icon.svg);
      assert((await fs.readFile(files.noticePath, "utf8")).includes("Copyright"));
      assert.equal(JSON.parse(await fs.readFile(files.metadataPath, "utf8")).id, id);
      if (id.startsWith("lucide")) assert(icon.geometry.groups.every((group) => group.fill === null && group.cap === 2 && group.join === 2));
      if (id.includes("duotone")) assert.equal(icon.geometry.groups[0].opacity, 20);
    }
    await assert.rejects(getIcon("ph:not-an-existing-icon"), /not found/);
    await assert.rejects(getIcon("../../bad"), /icon ID/);
    await assert.rejects(getIcon("lucide:search", "url(bad)"), /Color/);
  } finally {
    await fs.rm(folder, { recursive: true });
  }
});

test("failed AE import removes its own incomplete layer and closes undo group", async () => {
  const source = await fs.readFile(path.join(__dirname, "../mcp/import-icon.jsx"), "utf8");
  let removed = 0;
  let ended = 0;
  let result;
  function CompItem() {}
  const comp = new CompItem();
  comp.id = 5;
  comp.layers = { addShape: () => ({ property: () => { throw new Error("Simulated shape error"); }, remove: () => removed++ }) };
  vm.runInNewContext(source, {
    scene: { compId: 5, icon: { id: "lucide:search" }, geometry: { groups: [{}] } },
    CompItem, app: { project: { numItems: 1, item: () => comp, renderQueue: { rendering: false } }, beginUndoGroup() {}, endUndoGroup() { ended++; } },
    writeMotionReceipt(value) { result = value; },
  });
  assert.equal(result.status, "error");
  assert.equal(removed, 1);
  assert.equal(ended, 1);
});
