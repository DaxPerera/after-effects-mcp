const fs = require("node:fs/promises");
const path = require("node:path");
const { randomUUID } = require("node:crypto");
const { spawn } = require("node:child_process");
const { setTimeout: delay } = require("node:timers/promises");

function scriptLiteral(value) {
  return JSON.stringify(value).replace(/[^\x20-\x7e]/g, (ch) => "\\u" + ch.charCodeAt(0).toString(16).padStart(4, "0"));
}

async function runJsx(input, folder, templateName) {
  const executable = process.env.AE_MOTION_AFTERFX || String.raw`C:\Program Files\Adobe\Adobe After Effects 2027\Support Files\AfterFX.exe`;
  await fs.access(executable);
  await fs.mkdir(folder, {recursive:true});
  const id = randomUUID();
  const scriptPath = path.join(folder, id + ".jsx");
  const receipt = path.join(folder, id + ".result.json");
  const template = await fs.readFile(path.join(__dirname, templateName), "utf8");
  const writer = await fs.readFile(path.join(__dirname, "write-receipt.jsx"), "utf8");
  const source = "var scene = " + scriptLiteral(input) + ";\nvar receiptPath = " + scriptLiteral(receipt) + ";\n" + writer + "\n" + template;
  await fs.writeFile(scriptPath, source, {flag:"wx"});
  const child = spawn(executable, ["-r", scriptPath], {windowsHide:true, stdio:"ignore", detached:true});
  await new Promise((resolve, reject) => { child.once("spawn", resolve); child.once("error", reject); });
  child.unref();
  for (let i = 0; i < 40; i++) {
    await delay(250);
    try {
      const result = JSON.parse((await fs.readFile(receipt, "utf8")).replace(/^\uFEFF/, ""));
      await fs.unlink(scriptPath).catch(() => {});
      return {id,...result};
    } catch (error) {
      if (error.code !== "ENOENT" && !(error instanceof SyntaxError)) throw error;
    }
  }
  return {id,status:"submitted",message:"Waiting for an After Effects receipt. Check status before resubmitting."};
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
