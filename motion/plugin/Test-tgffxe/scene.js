const MATCH = {
  position: "ADBE Position",
  opacity: "ADBE Opacity",
};
const example = {
  version: 1,
  name: "Launch Title",
  width: 1920,
  height: 1080,
  fps: 30,
  frames: 360,
  layers: [
    { id: "background", type: "rectangle", size: [1920, 1080], position: [960, 540], color: [0.035, 0.055, 0.10] },
    { id: "accent", type: "rectangle", size: [120, 8], position: [220, 400], color: [0.30, 0.95, 0.72],
      keyframes: { opacity: [{ frame: 3, value: 0 }, { frame: 16, value: 100 }] } },
    { id: "headline", type: "text", text: "DESIGN IN MOTION", fontSize: 96, position: [160, 550], color: [1, 1, 1],
      keyframes: { position: [{ frame: 8, value: [160, 590] }, { frame: 26, value: [160, 550] }],
        opacity: [{ frame: 8, value: 0 }, { frame: 26, value: 100 }] } },
    { id: "subtitle", type: "text", text: "An editable After Effects scene", fontSize: 42, position: [166, 645],
      color: [0.72, 0.83, 0.96], keyframes: { opacity: [{ frame: 20, value: 0 }, { frame: 42, value: 100 }] } },
  ],
};

function requireValue(ok, message) {
  if (!ok) throw new Error(message);
}
function inRange(value, min, max) {
  return Number.isFinite(value) && value >= min && value <= max;
}
function vector(value, size, min, max) {
  return Array.isArray(value) && value.length === size && value.every((n) => inRange(n, min, max));
}
function validateScene(scene) {
  requireValue(scene && scene.version === 1, "Use scene format version 1.");
  requireValue(typeof scene.name === "string" && scene.name.trim() && scene.name.length <= 120, "Provide a scene name of up to 120 characters.");
  for (const dimension of ["width", "height"]) {
    requireValue(Number.isInteger(scene[dimension]) && inRange(scene[dimension], 4, 8192), dimension + " must be 4–8192 pixels.");
  }
  requireValue(Number.isInteger(scene.fps) && inRange(scene.fps, 1, 120), "fps must be an integer from 1 to 120.");
  requireValue(Number.isInteger(scene.frames) && inRange(scene.frames, 1, scene.fps * 600), "Duration must be 1 frame to 10 minutes.");
  requireValue(Array.isArray(scene.layers) && inRange(scene.layers.length, 1, 100), "Provide 1–100 layers.");
  const ids = new Set();
  for (const layer of scene.layers) {
    requireValue(layer && typeof layer.id === "string" && /^[a-zA-Z0-9_-]{1,64}$/.test(layer.id) && !ids.has(layer.id), "Each layer needs a unique ID.");
    ids.add(layer.id);
    const prefix = layer.id + ": ";
    requireValue(vector(layer.position, 2, -32768, 32768), prefix + "position needs two coordinates.");
    requireValue(vector(layer.color, 3, 0, 1), prefix + "color needs three values from 0 to 1.");
    if (layer.type === "text") {
      requireValue(typeof layer.text === "string" && layer.text.length > 0 && layer.text.length <= 4000, prefix + "provide text.");
      requireValue(inRange(layer.fontSize, 1, 1296), prefix + "fontSize must be 1–1296.");
    } else {
      requireValue(layer.type === "rectangle", prefix + "supported types are text and rectangle.");
      requireValue(vector(layer.size, 2, 1, 8192), prefix + "size needs width and height.");
    }
    if (layer.keyframes === undefined) continue;
    requireValue(layer.keyframes && typeof layer.keyframes === "object" && !Array.isArray(layer.keyframes), prefix + "keyframes must be an object.");
    for (const [property, keys] of Object.entries(layer.keyframes)) {
      requireValue(property === "position" || property === "opacity", prefix + "unsupported keyframe property " + property);
      requireValue(Array.isArray(keys) && inRange(keys.length, 1, 120), prefix + "provide 1–120 keyframes.");
      let previous = -1;
      for (const key of keys) {
        requireValue(key && Number.isInteger(key.frame) && key.frame > previous && key.frame < scene.frames,
          prefix + "keyframes must be on increasing frames within the scene.");
        requireValue(property === "position" ? vector(key.value, 2, -32768, 32768) : inRange(key.value, 0, 100),
          prefix + "invalid " + property + " keyframe value.");
        requireValue(key.interpolation === undefined || ["linear", "smooth", "hold"].includes(key.interpolation),
          prefix + "interpolation must be linear, smooth, or hold.");
        requireValue(key.influence === undefined || (key.interpolation === "smooth" && inRange(key.influence, 0.1, 100)),
          prefix + "influence requires smooth interpolation and must be 0.1–100.");
        previous = key.frame;
      }
    }
  }
  return scene;
}

function buildScene(ae, scene) {
  validateScene(scene);
  for (const layer of scene.layers) {
    for (const keys of Object.values(layer.keyframes || {})) {
      requireValue(keys.every((key) => !key.interpolation || key.interpolation === "linear"),
        "Smooth and hold interpolation currently require the JSX host.");
    }
  }
  const app = ae.app;
  requireValue(app.project, "Open a project in After Effects first.");
  let composition;
  let stage = "create composition";
  app.beginUndoGroup("Build Motion Scene");
  try {
    composition = app.project.items.addComp(scene.name, scene.width, scene.height, 1, scene.frames / scene.fps, scene.fps);
    const layers = [];
    for (const spec of scene.layers) {
      stage = "build layer " + spec.id;
      const layer = spec.type === "text" ? composition.layers.addText(spec.text) : composition.layers.addShape();
      layer.name = spec.id;
      layer.inPoint = 0;
      layer.outPoint = scene.frames / scene.fps;
      if (spec.type === "text") {
        const source = layer.property("ADBE Text Properties").property("ADBE Text Document");
        const document = source.value;
        document.fontSize = spec.fontSize;
        document.applyFill = true;
        document.fillColor = spec.color;
        source.setValue(document);
      } else {
        const contents = layer.property("ADBE Root Vectors Group");
        contents.addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue(spec.size);
        contents.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue([...spec.color, 1]);
      }
      const transform = layer.property("ADBE Transform Group");
      const position = transform.property(MATCH.position);
      const coordinates = (value) => position.value.length === 3 ? [...value, position.value[2]] : value;
      position.setValue(coordinates(spec.position));
      for (const [name, keys] of Object.entries(spec.keyframes || {})) {
        const property = transform.property(MATCH[name]);
        for (const key of keys) {
          property.setValueAtTime(key.frame / scene.fps, name === "position" ? coordinates(key.value) : key.value);
        }
      }
      layers.push({ sceneId: spec.id, layerId: layer.id });
    }
    return { compositionId: composition.id, name: composition.name, layers };
  } catch (error) {
    let recovery = "";
    if (composition) {
      try { composition.remove(); }
      catch (cleanupError) { recovery = " Use Edit > Undo to remove the incomplete scene."; }
    }
    throw new Error("Could not " + stage + ": " + String(error) + recovery);
  } finally {
    app.endUndoGroup();
  }
}

module.exports = { buildScene, example, validateScene };
