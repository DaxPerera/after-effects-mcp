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
      "motion_icons_import", "motion_ae_preview_frame", "motion_reference_view",
      "motion_effect_guide", "motion_ae_add_effect", "motion_rea_status",
      "motion_rea_tools", "motion_rea_call", "motion_docs_search",
      "motion_stylize_effects"]) {
      assert(names.includes(name), "Missing tool: " + name);
    }
    const guide = await client.callTool({name:"motion_effect_guide", arguments:{query:"glass"}});
    assert(JSON.parse(guide.content[0].text).effects.length > 0);
    const docs = await client.callTool({name:"motion_docs_search",arguments:{query:"mask"}});
    assert.equal(JSON.parse(docs.content[0].text).indexed,206);
    const stylize = await client.callTool({name:"motion_stylize_effects",arguments:{query:"glow"}});
    assert(JSON.parse(stylize.content[0].text).effects.some(effect=>effect.matchName==="ADBE Glo2"));
    const reaStatus = await client.callTool({name:"motion_rea_status", arguments:{}});
    assert.equal(JSON.parse(reaStatus.content[0].text).installed, true);
    const reaTools = await client.callTool({name:"motion_rea_tools", arguments:{query:"binary_session",limit:3}});
    assert(JSON.parse(reaTools.content[0].text).total > 0);
    const reaCall = await client.callTool({name:"motion_rea_call", arguments:{name:"binary_session",arguments:{}}});
    assert.notEqual(reaCall.isError, true);
    assert(reaCall.content.length > 0);
    const result = await client.callTool({ name: "motion_scene_example", arguments: {} });
    assert.equal(JSON.parse(result.content[0].text).version, 1);
    console.log("Original and motion tools are available on one MCP connection.");
  } finally {
    await client.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
