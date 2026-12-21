const ae = require("aftereffects");
const { buildScene, example } = require("./scene");

window.addEventListener("load", () => {
  const input = document.getElementById("scene-json");
  const status = document.getElementById("scene-status");
  const build = document.getElementById("build-scene");
  document.getElementById("scene-example").addEventListener("click", () => {
    input.value = JSON.stringify(example, null, 2);
    status.textContent = "Sample loaded. Build it or edit the JSON.";
  });
  build.addEventListener("click", () => {
    build.disabled = true;
    try {
      const scene = JSON.parse(input.value);
      const result = buildScene(ae, scene);
      status.textContent = "Created " + result.name + " (#" + result.compositionId + ") with " + result.layers.length + " editable layers.";
    } catch (error) {
      status.textContent = String(error);
    } finally {
      build.disabled = false;
    }
  });
});
