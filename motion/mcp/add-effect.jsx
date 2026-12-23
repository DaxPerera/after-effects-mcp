(function addEffect() {
    var effect = null, undo = false, result;
    try {
        var comp = null, layer = null;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.id === scene.compId) { comp = item; break; }
        }
        if (!comp) throw new Error("Composition not found.");
        for (var j = 1; j <= comp.numLayers; j++) {
            if (comp.layer(j).id === scene.layerId) { layer = comp.layer(j); break; }
        }
        if (!layer || layer.locked) throw new Error("Layer not found or locked.");
        var parade = layer.property("ADBE Effect Parade");
        if (!parade || !parade.canAddProperty(scene.matchName)) throw new Error("Effect is unavailable on this layer.");
        app.beginUndoGroup("MCP Add Effect");
        undo = true;
        effect = parade.addProperty(scene.matchName);
        if (!effect) throw new Error("Effect could not be added.");
        result = {status:"completed",compId:comp.id,layerId:layer.id,
            matchName:effect.matchName,index:effect.propertyIndex,
            path:["ADBE Effect Parade",effect.propertyIndex]};
    } catch (error) {
        if (effect) { try { effect.remove(); } catch (cleanupError) {} }
        result = {status:"error",message:String(error)};
    } finally { if (undo) app.endUndoGroup(); }
    writeMotionReceipt(result);
})();
