const fs = require("node:fs");
const path = require("node:path");
const { Client } = require("@modelcontextprotocol/sdk/client/index.js");
const { StdioClientTransport } = require("@modelcontextprotocol/sdk/client/stdio.js");
const { z } = require("zod");

const packageRoot = path.join(__dirname, "node_modules");
const bundledNode = path.join(packageRoot, "node", "bin", process.platform === "win32" ? "node.exe" : "node");
const bundledEntry = path.join(packageRoot, "rea-agents", "scripts", "rea.mjs");
let connection;

function readiness() {
  const node = process.env.AE_MOTION_REA_NODE || bundledNode;
  const entry = process.env.AE_MOTION_REA_ENTRY || bundledEntry;
  return { installed: fs.existsSync(node) && fs.existsSync(entry), node, entry };
}

async function connectRea() {
  if (!connection) {
    connection = (async () => {
      const paths = readiness();
      if (!paths.installed) throw new Error("REA is missing. Run npm install in the repository root.");
      const client = new Client({ name:"after-effects-motion-rea", version:"0.1.0" });
      try {
        await client.connect(new StdioClientTransport({
          command:paths.node, args:[paths.entry, "mcp"], stderr:"pipe"
        }), { timeout:30000 });
        process.stdin.once("end", () => { void client.close().catch(() => {}); });
        return client;
      } catch (error) {
        await client.close().catch(() => {});
        throw error;
      }
    })().catch(error => { connection = undefined; throw error; });
  }
  return connection;
}

function registerReaTools(server) {
  const text = value => ({content:[{type:"text",text:JSON.stringify(value)}]});
  server.registerTool("motion_rea_status", {
    description:"Check whether the bundled REA analysis server is installed. REA starts when a REA tool is called.",
    annotations:{readOnlyHint:true}
  }, () => text(readiness()));
  server.registerTool("motion_rea_tools", {
    description:"Search the bundled REA tool catalog by name or description. Use motion_rea_call with an exact returned name and its input schema.",
    annotations:{readOnlyHint:true},
    inputSchema:{query:z.string().max(120).default(""),offset:z.number().int().nonnegative().default(0),limit:z.number().int().min(1).max(30).default(20)}
  }, async ({query,offset,limit}) => {
    const client = await connectRea();
    const all = (await client.listTools()).tools;
    const q = query.toLowerCase();
    const matches = all.filter(tool => !q || (tool.name + " " + (tool.description || "")).toLowerCase().includes(q));
    return text({total:matches.length,offset,tools:matches.slice(offset,offset+limit).map(tool=>({
      name:tool.name,description:tool.description,inputSchema:tool.inputSchema
    }))});
  });
  server.registerTool("motion_rea_call", {
    description:"Call an exact tool exposed by the bundled REA MCP server. Discover its name and input schema with motion_rea_tools first. REA tools investigate artifacts and may require optional providers.",
    inputSchema:{name:z.string().min(1).max(120),arguments:z.record(z.string(),z.unknown()).default({})}
  }, async input => {
    const client = await connectRea();
    const names = (await client.listTools()).tools;
    if (!names.some(tool => tool.name === input.name)) throw new Error("REA tool not found. Use motion_rea_tools.");
    return client.callTool({name:input.name,arguments:input.arguments},undefined,{timeout:120000});
  });
}

module.exports = {registerReaTools,readiness};
