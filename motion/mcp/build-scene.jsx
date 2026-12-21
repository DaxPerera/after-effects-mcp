(function buildMotionScene() {
    function applyInterpolation(property, keys) {
        for (var i = 0; i < keys.length; i++) {
            var mode = keys[i].interpolation || "linear";
            var type = mode === "smooth" ? KeyframeInterpolationType.BEZIER :
                mode === "hold" ? KeyframeInterpolationType.HOLD : KeyframeInterpolationType.LINEAR;
            property.setInterpolationTypeAtKey(i + 1, type, type);
            if (mode === "smooth") {
                var count = property.keyInTemporalEase(i + 1).length;
                var incoming = [];
                var outgoing = [];
                var influence = keys[i].influence === undefined ? 66 : keys[i].influence;
                for (var d = 0; d < count; d++) {
                    incoming.push(new KeyframeEase(0, influence));
                    outgoing.push(new KeyframeEase(0, influence));
                }
                property.setTemporalEaseAtKey(i + 1, incoming, outgoing);
            }
        }
    }
    var composition;
    var result;
    var undoOpen = false;
    try {
        app.beginUndoGroup("Build MCP Motion Scene");
        undoOpen = true;
        composition = app.project.items.addComp(scene.name, scene.width, scene.height, 1, scene.frames / scene.fps, scene.fps);
        var layers = [];
        for (var i = 0; i < scene.layers.length; i++) {
            var spec = scene.layers[i];
            var layer = spec.type === "text" ? composition.layers.addText(spec.text) : composition.layers.addShape();
            layer.name = spec.id;
            layer.inPoint = 0;
            layer.outPoint = scene.frames / scene.fps;
            if (spec.type === "text") {
                var source = layer.property("ADBE Text Properties").property("ADBE Text Document");
                var text = source.value;
                text.fontSize = spec.fontSize;
                text.applyFill = true;
                text.fillColor = spec.color;
                text.justification = ParagraphJustification.LEFT_JUSTIFY;
                source.setValue(text);
            } else {
                var contents = layer.property("ADBE Root Vectors Group");
                contents.addProperty("ADBE Vector Shape - Rect").property("ADBE Vector Rect Size").setValue(spec.size);
                contents.addProperty("ADBE Vector Graphic - Fill").property("ADBE Vector Fill Color").setValue(spec.color.concat([1]));
            }
            var transform = layer.property("ADBE Transform Group");
            var position = transform.property("ADBE Position");
            var z = position.value.length === 3 ? position.value[2] : null;
            position.setValue(z === null ? spec.position : spec.position.concat([z]));
            var positionKeys = spec.keyframes && spec.keyframes.position || [];
            var opacityKeys = spec.keyframes && spec.keyframes.opacity || [];
            for (var j = 0; j < positionKeys.length; j++) {
                var key = positionKeys[j];
                position.setValueAtTime(key.frame / scene.fps, z === null ? key.value : key.value.concat([z]));
            }
            var opacity = transform.property("ADBE Opacity");
            for (var k = 0; k < opacityKeys.length; k++) {
                opacity.setValueAtTime(opacityKeys[k].frame / scene.fps, opacityKeys[k].value);
            }
            applyInterpolation(position, positionKeys);
            applyInterpolation(opacity, opacityKeys);
            layers.push({sceneId:spec.id, layerId:layer.id, positionKeys:position.numKeys, opacityKeys:opacity.numKeys, positionEase:position.numKeys ? position.keyInTemporalEase(1)[0].influence : null});
        }
        result = {status:"completed", compositionId:composition.id, name:composition.name, layers:layers};
    } catch (error) {
        var message = String(error);
        if (composition) {
            try { composition.remove(); }
            catch (cleanup) { message += " The incomplete composition could not be removed."; }
        }
        result = {status:"error", message:message};
    } finally {
        if (undoOpen) app.endUndoGroup();
    }

    writeMotionReceipt(result);
})();
