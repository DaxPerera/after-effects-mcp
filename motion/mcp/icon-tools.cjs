const path = require("node:path");
const { z } = require("zod");
const { collections, searchIcons, getIcon, exportIcon } = require("./icon-library.cjs");
const { callBetterIcons } = require("./better-icons-client.cjs");
const { iconJsx } = require("./jsx-transport.cjs");

const collection = z.enum(["lucide", "ph", "tabler"]);
const iconId = z.string().regex(/^(lucide|ph|tabler):[a-z0-9]+(?:-[a-z0-9]+)*$/);
const color = z.string().regex(/^#[0-9a-f]{6}$/i).default("#ffffff");
const text = (value) => ({ content: [{ type: "text", text: JSON.stringify(value) }] });

function registerIconTools(server, queueFolder) {
  const assetFolder = path.join(path.dirname(queueFolder), "assets", "icons");
  server.registerTool("motion_icons_collections", {
    description: "List installed Lucide, Phosphor and Tabler icon catalogs with versions, counts and licenses. Iconify supplies offline SVG data. Better Icons discovery is also available online.",
    annotations: { readOnlyHint: true },
  }, () => text({ collections: collections() }));

  server.registerTool("motion_icons_search", {
    description: "Search icon names across Lucide, Phosphor and Tabler. Default local search works offline. Better Icons provider uses its upstream MCP and Iconify online search; results may include newer icons absent from the pinned local catalogs.",
    annotations: { readOnlyHint: true },
    inputSchema: {
      query: z.string().trim().min(1).max(100), collection: collection.optional(),
      provider: z.enum(["local", "better-icons"]).default("local"),
      offset: z.number().int().nonnegative().default(0), limit: z.number().int().min(1).max(50).default(24),
    },
  }, async (input) => {
    if (input.provider === "local") return text(searchIcons(input));
    if (input.offset) throw new Error("Better Icons search does not support offset.");
    if (!input.collection) throw new Error("Choose a collection for Better Icons search.");
    return callBetterIcons("search_icons", { query: input.query, prefix: input.collection, limit: input.limit });
  });

  server.registerTool("motion_icons_get", {
    description: "Get an icon's SVG, source and license. Local retrieval also writes cached SVG and full license notices. Better Icons provider retrieves upstream SVG for comparison; use local mode for editable AE compatibility checks and import.",
    inputSchema: { id: iconId, color, provider: z.enum(["local", "better-icons"]).default("local") },
  }, async (input) => {
    if (input.provider === "better-icons") return callBetterIcons("get_icon", { icon_id: input.id, color: input.color, format: "svg" });
    const icon = await getIcon(input.id, input.color);
    const files = await exportIcon(icon, assetFolder);
    const { geometry, ...details } = icon;
    return text({ ...details, ...files, editableGeometry: geometry ? { groups: geometry.groups.length, paths: geometry.groups.reduce((count, group) => count + group.paths.length, 0) } : null });
  });

  server.registerTool("motion_icons_import", {
    description: "Create a new editable native shape layer from a local Lucide, Phosphor or Tabler icon in an identified open composition. Keeps fill/stroke, compound paths, opacity and attribution. Each call adds a layer; check job status before retrying a submitted call. Unsupported SVG features fail before AE is changed.",
    inputSchema: {
      compId: z.number().int().positive(), id: iconId, color,
      size: z.number().finite().min(1).max(4096).default(160).describe("Longest icon dimension in composition pixels."),
      position: z.tuple([z.number().finite(), z.number().finite()]).optional().describe("Icon center in composition pixels. Defaults to composition center."),
      name: z.string().min(1).max(120).optional(),
    },
  }, async (input) => {
    const icon = await getIcon(input.id, input.color);
    if (!icon.geometry) throw new Error("This icon can be retrieved as SVG but cannot be imported as editable shapes: " + icon.importError);
    const files = await exportIcon(icon, assetFolder);
    const imported = await iconJsx({ compId: input.compId, size: input.size, position: input.position, name: input.name,
      geometry: icon.geometry, icon: { id: icon.id, source: icon.source, license: icon.license.spdx, noticePath: files.noticePath } }, queueFolder);
    return { ...text({ ...imported, ...files, source: icon.source, license: { title: icon.license.title, spdx: icon.license.spdx } }), isError: imported.status === "error" };
  });
}

module.exports = { registerIconTools };
