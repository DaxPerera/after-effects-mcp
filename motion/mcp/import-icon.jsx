(function importMotionIcon() {
    var result;
    var layer;
    var undoOpen = false;
    try {
        var comp;
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.id === scene.compId) { comp = item; break; }
        }
        if (!comp) throw new Error("Composition ID was not found in the open project.");
        if (app.project.renderQueue.rendering) throw new Error("Wait for the current render to finish.");
        app.beginUndoGroup("MCP Import Editable Icon");
        undoOpen = true;
        layer = comp.layers.addShape();
        layer.name = scene.name || scene.icon.id;
        layer.comment = scene.icon.id + " | " + scene.icon.source + " | " + scene.icon.license + " | " + scene.icon.noticePath;
        var totalPaths = 0;
        // AE paints its top group above lower groups. SVG paints later nodes
        // over earlier ones, so append the source groups in reverse order.
        for (var g = scene.geometry.groups.length - 1; g >= 0; g--) {
            var spec = scene.geometry.groups[g];
            var contents = layer.property("ADBE Root Vectors Group");
            var group = contents.addProperty("ADBE Vector Group");
            var groupIndex = group.propertyIndex;
            group.name = "SVG element " + (g + 1);
            var vectors = group.property("ADBE Vectors Group");
            for (var p = 0; p < spec.paths.length; p++) {
                var pathSpec = spec.paths[p];
                var shape = new Shape();
                shape.vertices = pathSpec.vertices;
                shape.inTangents = pathSpec.inTangents;
                shape.outTangents = pathSpec.outTangents;
                shape.closed = pathSpec.closed;
                vectors.addProperty("ADBE Vector Shape - Group").property("ADBE Vector Shape").setValue(shape);
                totalPaths++;
            }
            if (spec.fill) {
                var fill = vectors.addProperty("ADBE Vector Graphic - Fill");
                fill.property("ADBE Vector Fill Color").setValue(spec.fill.concat([1]));
                fill.property("ADBE Vector Fill Opacity").setValue(spec.fillOpacity);
                fill.property("ADBE Vector Fill Rule").setValue(spec.fillRule);
            }
            if (spec.stroke && spec.strokeWidth > 0) {
                var stroke = vectors.addProperty("ADBE Vector Graphic - Stroke");
                stroke.property("ADBE Vector Stroke Color").setValue(spec.stroke.concat([1]));
                stroke.property("ADBE Vector Stroke Opacity").setValue(spec.strokeOpacity);
                stroke.property("ADBE Vector Stroke Width").setValue(spec.strokeWidth);
                stroke.property("ADBE Vector Stroke Line Cap").setValue(spec.cap);
                stroke.property("ADBE Vector Stroke Line Join").setValue(spec.join);
                if (spec.join === 1) stroke.property("ADBE Vector Stroke Miter Limit").setValue(spec.miterLimit);
            }
            // Adding indexed children invalidates references. Reacquire.
            group = layer.property("ADBE Root Vectors Group").property(groupIndex);
            group.property("ADBE Vector Transform Group").property("ADBE Vector Group Opacity").setValue(spec.opacity);
        }
        var box = scene.geometry.viewBox;
        var transform = layer.property("ADBE Transform Group");
        transform.property("ADBE Anchor Point").setValue([box[0] + box[2] / 2, box[1] + box[3] / 2]);
        transform.property("ADBE Position").setValue(scene.position || [comp.width / 2, comp.height / 2]);
        var scale = scene.size / Math.max(box[2], box[3]) * 100;
        transform.property("ADBE Scale").setValue([scale, scale]);
        result = { status:"completed", compId:comp.id, iconId:scene.icon.id,
            layerId:layer.id, layerIndex:layer.index, name:layer.name,
            editable:true, groupCount:scene.geometry.groups.length, pathCount:totalPaths,
            paths: { contents:["ADBE Root Vectors Group"], transform:["ADBE Transform Group"] } };
    } catch (error) {
        var message = String(error);
        if (layer) {
            try { layer.remove(); }
            catch (cleanup) { message += " Could not remove incomplete icon layer: " + String(cleanup); }
        }
        result = { status:"error", message:message };
    } finally {
        if (undoOpen) app.endUndoGroup();
    }
    writeMotionReceipt(result);
})();
