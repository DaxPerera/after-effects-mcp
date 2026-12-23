const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { setTimeout: delay } = require("node:timers/promises");

function scriptLiteral(value) {
  return JSON.stringify(value).replace(/[^\x20-\x7e]/g, ch => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
}

async function runJsx(input, folder, templateName) {
  await fs.mkdir(folder, {recursive:true});
  const heartbeat = path.join(folder, ".motion-bridge-heartbeat");
  let stat;
  try { stat = await fs.stat(heartbeat); }
  catch (error) { if (error.code !== "ENOENT") throw error; }
  if (!stat || Date.now() - stat.mtimeMs > 5000) {
    throw new Error("AE queue bridge is not running. Run mcp/motion-queue-bridge.jsx in After Effects and start the bridge for this queue.");
  }
  const entries = await fs.readdir(folder);
  if (entries.some(name => name.endsWith(".bridge-running.jsx"))) {
    throw new Error("An interrupted AE job needs review. Inspect the open project and move the running file out of the queue before restarting the bridge.");
  }
  const id = randomUUID();
  const pending = path.join(folder, id + ".bridge-pending.jsx");
  const temporary = path.join(folder, id + ".bridge-tmp");
  const receipt = path.join(folder, id + ".result.json");
  const template = await fs.readFile(path.join(__dirname, templateName), "utf8");
  const writer = await fs.readFile(path.join(__dirname, "write-receipt.jsx"), "utf8");
  const source = "(function () {\nif (new Date().getTime() > " + (Date.now() + 30000) +
    ") throw new Error('MCP job expired before execution.');\nvar scene = " + scriptLiteral(input) +
    ";\nvar receiptPath = " + scriptLiteral(receipt) + ";\n" + writer + "\n" + template + "\n})();";
  await fs.writeFile(temporary, source, {flag:"wx"});
  await fs.rename(temporary, pending);
  for (let i = 0; i < 40; i++) {
    await delay(250);
    try {
      const result = JSON.parse((await fs.readFile(receipt, "utf8")).replace(/^\uFEFF/, ""));
      return {id,...result};
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
  }
  return {id,status:"submitted",message:"Waiting for the AE queue bridge. Check status before resubmitting."};
}

module.exports = {
  effectJsx: (input, folder) => runJsx(input, folder, "add-effect.jsx"),
  previewJsx: (input, folder) => runJsx(input, folder, "preview-frame.jsx"),
  iconJsx: (input, folder) => runJsx(input, folder, "import-icon.jsx"),
  submitJsx: (input, folder) => runJsx(input, folder, "build-scene.jsx"),
  expressionJsx: (input, folder) => runJsx(input, folder, "set-expression.jsx"),
  editJsx: (input, folder) => runJsx(input, folder, "edit-property.jsx"),
  inspectJsx: (input, folder) => runJsx(input, folder, "inspect-ae.jsx"),
};
