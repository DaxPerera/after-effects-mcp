const path = require("node:path");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");

// Expose only discovery and retrieval. Better Icons also has project-writing
// tools, which are outside this adapter's job.
async function callBetterIcons(name, args) {
  if (!["search_icons", "get_icon"].includes(name)) throw new Error("Unsupported Better Icons operation.");
  const client = new Client({ name: "after-effects-motion-icons", version: "0.2.0" });
  const executable = path.join(path.dirname(require.resolve("better-icons/package.json")), "dist", "index.js");
  const transport = new StdioClientTransport({ command: process.execPath, args: [executable], stderr: "pipe" });
  try {
    await client.connect(transport, { timeout: 15000 });
    const response = await client.callTool({ name, arguments: args }, undefined, { timeout: 20000 });
    if (response.isError) throw new Error(response.content.filter((item) => item.type === "text").map((item) => item.text).join("\n"));
    return response;
  } finally {
    await client.close();
  }
}

module.exports = { callBetterIcons };
