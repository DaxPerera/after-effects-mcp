const fs = require("node:fs/promises");
const { setTimeout: delay } = require("node:timers/promises");
const { PNG } = require("pngjs");

async function previewResult(result, attempts = 1) {
  if (result.status !== "rendering" || !result.previewPath) return { data: result };
  for (let attempt = 0; attempt < attempts; attempt++) {
    try {
      const file = await fs.readFile(result.previewPath);
      if (file.length > 16000000) throw new Error("Preview exceeds the image transfer size limit.");
      // File existence alone is insufficient: AE can still be writing the PNG.
      const decoded = PNG.sync.read(file, { checkCRC: true });
      if (decoded.width !== result.width || decoded.height !== result.height) throw new Error("Preview dimensions differ from the requested composition.");
      return { data: { ...result, status: "completed" }, image: { type: "image", mimeType: "image/png", data: file.toString("base64") } };
    } catch (error) {
      if (error.code && error.code !== "ENOENT") throw error;
      if (error.message.includes("exceeds") || error.message.includes("dimensions differ")) throw error;
      if (attempt + 1 < attempts) await delay(250);
    }
  }
  return { data: result };
}

module.exports = { previewResult };
