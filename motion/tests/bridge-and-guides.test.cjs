const test = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs/promises");
const os = require("node:os");
const path = require("node:path");
const { effectGuides, stylizeEffects } = require("../mcp/docs-tools.cjs");
const { inspectJsx } = require("../mcp/jsx-transport.cjs");

test("effect guides retain categories and source links", () => {
  const guides = effectGuides();
  assert.ok(guides.length >= 70);
  assert.equal(stylizeEffects().length,15);
  assert.ok(stylizeEffects().every(x => x.category === "Stylize"));
  assert.ok(guides.some(x => x.name === "Gaussian Blur" && x.category === "Blur & Sharpen"));
  assert.ok(guides.every(x => x.source.startsWith("https://") && x.matchName));
});

test("bridge refuses missing heartbeat and interrupted jobs", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"motion-bridge-test-"));
  try {
    await assert.rejects(inspectJsx({section:"project"},dir),/not running/);
    await fs.writeFile(path.join(dir,".motion-bridge-heartbeat"),"test");
    await fs.writeFile(path.join(dir,"test.bridge-running.jsx"),"");
    await assert.rejects(inspectJsx({section:"project"},dir),/interrupted/);
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
});

test("bridge queues an isolated script and reads a receipt", async () => {
  const dir = await fs.mkdtemp(path.join(os.tmpdir(),"motion-bridge-test-"));
  try {
    await fs.writeFile(path.join(dir,".motion-bridge-heartbeat"),"test");
    const request = inspectJsx({section:"project"},dir);
    let pending;
    for (let i=0; i<100 && !pending; i++) {
      pending = (await fs.readdir(dir)).find(f => f.endsWith(".bridge-pending.jsx"));
      if (!pending) await new Promise(resolve => setTimeout(resolve,10));
    }
    assert.ok(pending);
    const script = await fs.readFile(path.join(dir,pending),"utf8");
    assert.ok(script.startsWith("(function ()"));
    const id = pending.split(".")[0];
    await fs.writeFile(path.join(dir,id+".result.json"),JSON.stringify({status:"completed"}));
    assert.equal((await request).status,"completed");
  } finally { await fs.rm(dir,{recursive:true,force:true}); }
});
