(function previewFrame() {
    var result;
    var comp;
    var originalResolution;
    try {
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.id === scene.compId) { comp = item; break; }
        }
        if (!comp) throw new Error("Composition ID was not found in the open project.");
        if (scene.time < 0 || scene.time >= comp.duration) throw new Error("Preview time is outside the composition.");
        if (comp.width * comp.height > 9000000 || Math.max(comp.width, comp.height) > 4096) throw new Error("Preview supports compositions up to 4096 pixels and 9 megapixels.");
        if (app.project.renderQueue.rendering) throw new Error("Wait for the current render to finish.");
        if (typeof comp.saveFrameToPng !== "function") throw new Error("This After Effects host does not expose frame previews.");
        originalResolution = comp.resolutionFactor;
        comp.resolutionFactor = [1, 1];
        var file = new File(receiptPath.replace(/\.result\.json$/, ".png"));
        comp.saveFrameToPng(scene.time, file);
        result = { status:"rendering", compId:comp.id, time:scene.time, width:comp.width, height:comp.height, previewPath:file.fsName };
    } catch (error) {
        result = { status:"error", message:String(error) };
    } finally {
        if (originalResolution) comp.resolutionFactor = originalResolution;
    }
    writeMotionReceipt(result);
})();
