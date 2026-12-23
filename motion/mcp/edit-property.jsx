(function editProperty() {
    var result;
    var undoOpen = false;
    try {
        var comp;
        var layer;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.id === scene.compId) { comp = item; break; }
        }
        if (!comp) throw new Error("Composition ID was not found in the open project.");
        for (var j = 1; j <= comp.numLayers; j++) {
            if (comp.layer(j).id === scene.layerId) { layer = comp.layer(j); break; }
        }
        if (!layer) throw new Error("Layer ID was not found.");
        if (layer.locked) throw new Error("Layer is locked.");
        var property = layer;
        for (var k = 0; k < scene.path.length; k++) {
            property = property.property(scene.path[k]);
            if (!property) throw new Error("Property path was not found.");
        }
        if (property.propertyType !== PropertyType.PROPERTY) throw new Error("Target must be a value property.");
        if (property.matchName !== scene.expectedMatchName) throw new Error("Property identity changed. Inspect again.");
        if (property.expressionEnabled) throw new Error("An expression controls this property.");
        var value = property.value;
        if (typeof value !== "number" && typeof value !== "boolean" && !(value instanceof Array)) {
            throw new Error("This tool supports numeric, boolean and vector properties.");
        }
        if (value instanceof Array) {
            if (!(scene.value instanceof Array) || value.length !== scene.value.length) throw new Error("Vector dimensions must match the inspected value.");
        } else if (typeof scene.value !== typeof value) {
            throw new Error("Value type must match the inspected value.");
        }
        if (scene.time === undefined && property.numKeys > 0) throw new Error("Property is animated. Supply a keyframe time.");
        if (scene.time !== undefined && !property.canVaryOverTime) throw new Error("Property cannot be keyframed.");
        if (scene.time !== undefined && (scene.time < 0 || scene.time >= comp.duration)) throw new Error("Time is outside the composition.");
        var components = scene.value instanceof Array ? scene.value : [scene.value];
        for (var n = 0; n < components.length; n++) {
            if (typeof components[n] === "number" && ((property.hasMin && components[n] < property.minValue) ||
                (property.hasMax && components[n] > property.maxValue))) throw new Error("Value exceeds property limits.");
        }
        app.beginUndoGroup("MCP Edit Property");
        undoOpen = true;
        if (scene.time === undefined) property.setValue(scene.value);
        else property.setValueAtTime(scene.time, scene.value);
        result = {status:"completed",compId:comp.id,layerId:layer.id,matchName:property.matchName,
            value:scene.time === undefined ? property.value : property.valueAtTime(scene.time,true),keyframes:property.numKeys};
    } catch (error) {
        result = {status:"error",message:String(error)};
    } finally {
        if (undoOpen) app.endUndoGroup();
    }
    writeMotionReceipt(result);
})();
