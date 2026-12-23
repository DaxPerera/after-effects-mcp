const ae = require("aftereffects");
const fs = require("uxp").storage.localFileSystem;
const { buildScene } = require("./scene");

window.addEventListener("load", () => {
  const choose = document.getElementById("queue-folder");
  const process = document.getElementById("queue-process");
  const status = document.getElementById("queue-status");
  let folder;
  let busy = false;

  choose.addEventListener("click", async () => {
    if (busy) return;
    try {
      const selected = await fs.getFolder();
      if (!selected) return;
      folder = selected;
      status.textContent = "Queue folder selected.";
      process.disabled = false;
    } catch (error) {
      status.textContent = String(error);
    }
  });

  process.addEventListener("click", async () => {
    if (!folder || busy) return;
    busy = true;
    process.disabled = true;
    try {
      const entries = await folder.getEntries();
      const names = new Set(entries.map((entry) => entry.name));
      const pending = entries.filter((entry) => {
        if (!entry.isFile || !/^[a-f0-9-]{36}\.request\.json$/.test(entry.name)) return false;
        const id = entry.name.slice(0, 36);
        return !names.has(id + ".started.json") && !names.has(id + ".result.json");
      });
      if (!pending.length) {
        status.textContent = "No queued scenes.";
        return;
      }
      const request = pending[0];
      const id = request.name.slice(0, 36);
      const started = await folder.createFile(id + ".started.json", { overwrite: false });
      await started.write("{}");
      let outcome;
      try {
        const data = await request.read();
        if (data.length > 1024 * 1024) throw new Error("Scene exceeds the size limit.");
        outcome = { status: "completed", ...buildScene(ae, JSON.parse(data)) };
      } catch (error) {
        outcome = { status: "error", message: String(error) };
      }
      const response = await folder.createFile(id + ".result.json", { overwrite: false });
      await response.write(JSON.stringify(outcome));
      status.textContent = outcome.status === "completed" ? "Created " + outcome.name + "." : outcome.message;
    } catch (error) {
      status.textContent = String(error);
    } finally {
      busy = false;
      process.disabled = false;
    }
  });
});
