const fs = require("node:fs/promises");
const path = require("node:path");
const { createHash } = require("node:crypto");
const { PNG } = require("pngjs");
const { z } = require("zod");
const { effectJsx } = require("./jsx-transport.cjs");

const adobe = "https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/";
const guides = [
  ["Gaussian Blur", "soften background, glass, depth", "Blur a background copy beneath a masked panel. Use Repeat Edge Pixels to avoid dark edges.", "blur-sharpen-effects.html"],
  ["Fast Box Blur", "soften blur glass", "Use a blurred background copy for frosted panels. Adjust radius and iterations for the desired softness.", "blur-sharpen-effects.html"],
  [" Camera Lens Blur", "depth bokeh focus", "Use a depth map to vary focus and create lens bokeh. Preview highlights and render cost.", "blur-sharpen-effects.html"],
  ["Glow", "light neon bloom highlight", "Use threshold, radius and intensity to bloom bright edges. Preview at Best quality.", "stylize-effects.html"],
  ["Tint", "color monochrome duotone", "Map dark and light values to two colors, then mix with the original.", "color-correction-effects.html"],
  ["Curves", "color contrast grade", "Adjust tonal contrast and individual color channels. Check highlights and shadows.", "color-correction-effects.html"],
  ["Exposure", "brightness light grade", "Adjust exposure to brighten or darken the image. Check highlight clipping.", "color-correction-effects.html"],
  ["Turbulent Displace", "organic distortion liquid noise", "Displace pixels with procedural turbulence. Animate evolution gently for organic movement.", "distort-effects.html"],
  ["Displacement Map", "refraction glass warp", "Use another layer as a displacement map to refract the image. Align map and source.", "distort-effects.html"],
  ["Fractal Noise", "texture grain cloud procedural", "Generate procedural texture. Adjust contrast and scale and animate evolution for movement.", "noise-grain-effects.html"],
  ["Noise", "grain texture film", "Add subtle noise to reduce overly clean gradients. Check the result at full resolution.", "noise-grain-effects.html"],
  ["Drop Shadow", "shadow depth elevation", "Separate a layer from its background with soft shadow. Keep distance and softness consistent.", "perspective-effects.html"],
  ["CC Light Sweep", "shine highlight glass metallic", "Sweep a narrow highlight across a surface. Animate the center and keep the edge restrained.", "generate-effects.html"],
  ["Fill", "solid color recolor shape", "Apply a color to the layer's alpha silhouette.", "generate-effects.html"],
  ["Linear Wipe", "transition reveal motion", "Animate transition completion and feather for a directional reveal.", "transition-effects.html"],
  ["Motion Tile", "repeat tile movement edges", "Extend or repeat source imagery for moving backgrounds. Check seams.", "stylize-effects.html"],
];

function searchGuides(query = "") {
  const terms = query.toLowerCase().match(/[a-z0-9]+/g) || [];
  return guides.map(([name, tags, guidance, page]) => {
    const text = (name + " " + tags + " " + guidance).toLowerCase();
    const score = terms.filter(term => text.includes(term)).length;
    return { name: name.trim(), tags, guidance, source: adobe + page, score };
  }).filter(item => !terms.length || item.score > 0)
    .sort((a,b) => b.score - a.score || a.name.localeCompare(b.name));
}

async function readReference(filename) {
  if (!path.isAbsolute(filename)) throw new Error("Supply an absolute image path.");
  const ext = path.extname(filename).toLowerCase();
  if (![".png",".jpg",".jpeg"].includes(ext)) throw new Error("Use a PNG or JPEG reference.");
  const handle = await fs.open(filename, "r");
  let bytes;
  try {
    const stat = await handle.stat();
    if (!stat.isFile() || stat.size > 10 * 1024 * 1024) throw new Error("Reference must be a file under 10 MiB.");
    bytes = await handle.readFile();
  } finally { await handle.close(); }
  if (ext === ".png") {
    if (bytes.length < 24 || bytes.readUInt32BE(0) !== 0x89504e47) throw new Error("Invalid PNG.");
    const width = bytes.readUInt32BE(16), height = bytes.readUInt32BE(20);
    if (!width || !height || width * height > 16000000) throw new Error("PNG exceeds pixel limit.");
    PNG.sync.read(bytes, { checkCRC:true });
  } else if (bytes.length < 4 || bytes[0] !== 0xff || bytes[1] !== 0xd8 ||
      bytes[bytes.length-2] !== 0xff || bytes[bytes.length-1] !== 0xd9) {
    throw new Error("Invalid JPEG.");
  }
  return { type:"image", mimeType:ext === ".png" ? "image/png" : "image/jpeg", data:bytes.toString("base64"),
    sha256:createHash("sha256").update(bytes).digest("hex") };
}

function registerReferenceTools(server, folder) {
  const result = value => ({content:[{type:"text",text:JSON.stringify(value)}]});
  server.registerTool("motion_reference_view", {
    description:"Read a user-selected local PNG or JPEG for a vision-capable agent. Analyze layout, color, type and depth, then build editable AE layers and review previews. The image is returned to the client for analysis.",
    annotations:{readOnlyHint:true},
    inputSchema:{path:z.string().min(1).max(2048)}
  }, async input => {
    const {sha256,...image} = await readReference(input.path);
    return {content:[{type:"text",text:JSON.stringify({sha256,workflow:"Describe the visible design and motion, inspect installed effects, build editable layers, then compare preview frames."})},image]};
  });
  server.registerTool("motion_effect_guide", {
    description:"Search curated practical guidance for common AE effects. Use motion_ae_inspect with section effects to verify installed names and versions. The guide covers a subset of effects.",
    annotations:{readOnlyHint:true},
    inputSchema:{query:z.string().max(128).default("")}
  }, input => result({effects:searchGuides(input.query)}));
  server.registerTool("motion_ae_add_effect", {
    description:"Add an installed effect by matchName to a layer in the open project. Inspect installed effects first. Returns the effect index for property inspection and editing. Each call adds a new instance.",
    inputSchema:{compId:z.number().int().positive(),layerId:z.number().int().positive(),matchName:z.string().min(1).max(128)}
  }, async input => {
    const value = await effectJsx(input, folder);
    return {...result(value),isError:value.status === "error"};
  });
}

module.exports = { registerReferenceTools, searchGuides, readReference };
