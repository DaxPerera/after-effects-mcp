const { registerVideoReferenceTools } = require("./video-reference.cjs");
const { registerReaTools } = require("./rea-client.cjs");
const { registerDocsTools } = require("./docs-tools.cjs");
const { registerReferenceTools } = require("./reference-tools.cjs");
const { randomUUID } = require("node:crypto");
const fs = require("node:fs/promises");
const path = require("node:path");
const { z } = require("zod");
const { McpServer } = require("@modelcontextprotocol/sdk/server/mcp.js");
const { StdioServerTransport } = require("@modelcontextprotocol/sdk/server/stdio.js");
const { submitJsx, inspectJsx, editJsx, expressionJsx, previewJsx } = require("./jsx-transport.cjs");
const { previewResult } = require("./preview-result.cjs");
const { validateScene, example } = require("../plugin/Test-tgffxe/scene");
const { registerIconTools } = require("./icon-tools.cjs");

const folder = path.resolve(process.env.AE_MOTION_QUEUE || path.join(__dirname, "queue"));
function registerMotionTools(server) {
const result = (data) => ({ content: [{ type: "text", text: JSON.stringify(data) }] });
const jobId = z.string().regex(/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/);

server.registerTool("motion_scene_example", {
  description: "Get an example scene with editable text, rectangles and frame-based keyframes.",
  annotations: { readOnlyHint: true },
}, () => result(example));

server.registerTool("motion_scene_submit", {
  description: "Validate and queue a scene. The After Effects panel must process the request before a composition exists.",
  inputSchema: { scene: z.record(z.string(), z.unknown()).describe("Version 1 scene. Use motion_scene_example for the format."), host: z.enum(["jsx", "uxp"]).optional().describe("Use jsx for local After Effects 27.0, or omit to queue for the UXP panel.") },
}, async ({ scene, host }) => {
  const data = JSON.stringify(validateScene(scene));
  if (Buffer.byteLength(data) > 1024 * 1024) throw new Error("Scene JSON exceeds 1 MiB.");
  if (host === "jsx") return result(await submitJsx(JSON.parse(data), folder));
  await fs.mkdir(folder, { recursive: true });
  const id = randomUUID();
  const temporary = path.join(folder, id + ".tmp");
  await fs.writeFile(temporary, data, { flag: "wx" });
  await fs.rename(temporary, path.join(folder, id + ".request.json"));
  return result({ id, status: "queued" });
});

async function exists(name) {
  try { await fs.access(path.join(folder, name)); return true; }
  catch (error) { if (error.code === "ENOENT") return false; throw error; }
}

server.registerTool("motion_scene_status", {
  description: "Check whether a queued scene completed and get its composition and layer IDs.",
  inputSchema: { id: jobId },
  annotations: { readOnlyHint: true },
}, async ({ id }) => {
  if (await exists(id + ".result.json")) {
    try {
      const receipt = { id, ...JSON.parse((await fs.readFile(path.join(folder, id + ".result.json"), "utf8")).replace(/^\uFEFF/, "")) };
      const preview = await previewResult(receipt);
      const response = result(preview.data);
      if (preview.image) response.content.push(preview.image);
      return response;
    } catch (error) {
      if (!(error instanceof SyntaxError)) throw error;
      return result({ id, status: "result_pending" });
    }
  }
  if (await exists(id + ".bridge-running.jsx")) return result({ id, status: "started" });
  if (await exists(id + ".bridge-pending.jsx")) return result({ id, status: "queued" });
  if (await exists(id + ".jsx")) return result({ id, status: "submitted" });
  if (await exists(id + ".started.json")) return result({ id, status: "started" });
  return result({ id, status: await exists(id + ".request.json") ? "queued" : "unknown" });
});

server.registerTool("motion_ae_inspect", {
  description: "Inspect the live After Effects host. Start with project, list an identified composition's layers, explore layer property groups, or search installed effects. This does not edit the project.",
  annotations: { readOnlyHint: true },
  inputSchema: {
    section: z.enum(["project", "composition", "properties", "effects"]).default("project"),
    compId: z.number().int().positive().optional(),
    layerId: z.number().int().positive().optional(),
    path: z.array(z.union([z.number().int().positive(), z.string().min(1).max(128)])).max(16).default([]),
    query: z.string().max(128).default(""),
    offset: z.number().int().nonnegative().default(0),
    limit: z.number().int().min(1).max(100).default(30),
  },
}, async (input) => {
  if ((input.section === "composition" || input.section === "properties") && !input.compId) {
    throw new Error("Use project inspection to find a compId first.");
  }
  if (input.section === "properties" && !input.layerId) throw new Error("Use composition inspection to find a layerId first.");
  const inspection = await inspectJsx(input, folder);
  if (inspection.status === "error") return { ...result(inspection), isError:true };
  return result(inspection);
});
server.registerTool("motion_ae_set_property", {
  description: "Edit a numeric, boolean or vector property in the currently open project. Inspect first and pass the exact matchName. Animated properties require an explicit time in seconds. Expression-driven and locked targets are rejected.",
  inputSchema: {
    compId:z.number().int().positive(),
    layerId:z.number().int().positive(),
    path:z.array(z.union([z.number().int().positive(),z.string().min(1).max(128)])).min(1).max(16),
    expectedMatchName:z.string().min(1).max(128),
    value:z.union([z.number().finite(),z.boolean(),z.array(z.number().finite()).min(1).max(4)]),
    time:z.number().finite().nonnegative().optional(),
  },
}, async (input) => {
  const edit = await editJsx(input, folder);
  return { ...result(edit), isError:edit.status === "error" };
});
server.registerTool("motion_ae_set_expression", {
  description: "Apply or clear an expression on an inspected property in the open project. Empty expression clears it, preserving keyframes. Invalid expressions restore prior expression state. Validation evaluates one time sample.",
  inputSchema: {
    compId:z.number().int().positive(),
    layerId:z.number().int().positive(),
    path:z.array(z.union([z.number().int().positive(),z.string().min(1).max(128)])).min(1).max(16),
    expectedMatchName:z.string().min(1).max(128),
    expectedExpression:z.string().max(32000).describe("Exact expression from inspection. Prevents overwriting a changed expression."),
    expression:z.string().max(32000),
    time:z.number().finite().nonnegative().default(0),
  },
}, async (input) => {
  const edit = await expressionJsx(input, folder);
  return { ...result(edit), isError:edit.status === "error" };
});
registerIconTools(server, folder);
registerReferenceTools(server, folder);
registerVideoReferenceTools(server, folder);
registerReaTools(server);
registerDocsTools(server);
server.registerTool("motion_ae_preview_frame", {
  description: "Render a PNG review frame from an identified open composition. Returns image content only after PNG decode succeeds. If submitted/rendering, poll motion_scene_status with its job ID. Does not save the project or change the render queue.",
  inputSchema: { compId:z.number().int().positive(), time:z.number().finite().nonnegative().default(0) },
}, async (input) => {
  const receipt = await previewJsx(input, folder);
  const preview = await previewResult(receipt, 20);
  const response = { ...result(preview.data), isError: preview.data.status === "error" };
  if (preview.image) response.content.push(preview.image);
  return response;
});
}

module.exports = { registerMotionTools };

if (require.main === module) {
const server = new McpServer({ name: "after-effects-motion", version: "0.1.0" });
registerMotionTools(server);
server.connect(new StdioServerTransport()).catch((error) => {
  console.error(error);
  process.exitCode = 1;
});

}
