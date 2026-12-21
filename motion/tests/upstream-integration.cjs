const assert = require("node:assert/strict");
const path = require("node:path");
const motionRequire = require("node:module").createRequire(path.resolve(__dirname, "../mcp/package.json"));
const { Client } = motionRequire("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = motionRequire("@modelcontextprotocol/sdk/client/stdio.js");

(async () => {
  const client = new Client({ name: "integration-test", version: "1.0.0" });
  await client.connect(new StdioClientTransport({
    command: process.execPath,
    args: [path.resolve(__dirname, "../../build/index.js")],
  }));
  try {
    const names = (await client.listTools()).tools.map(tool => tool.name);
    for (const name of ["run-script", "motion_scene_example", "motion_ae_inspect",
      "motion_ae_set_property", "motion_ae_set_expression", "motion_icons_search",
      "motion_icons_import", "motion_ae_preview_frame"]) {
      assert(names.includes(name), "Missing tool: " + name);
    }
    const result = await client.callTool({ name: "motion_scene_example", arguments: {} });
    assert.equal(JSON.parse(result.content[0].text).version, 1);
    console.log("Original and motion tools are available on one MCP connection.");
  } finally {
    await client.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
