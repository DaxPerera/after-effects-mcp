(function setExpression() {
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
        if (!property.canSetExpression) throw new Error("Property does not support expressions.");
        var previous = property.expression;
        var wasEnabled = property.expressionEnabled;
        if (scene.expectedExpression !== undefined && previous !== scene.expectedExpression) throw new Error("Expression changed. Inspect again before replacing.");
        if (scene.time >= comp.duration) throw new Error("Validation time is outside the composition.");
        app.beginUndoGroup("MCP Set Expression");
        undoOpen = true;

        try {
            property.expression = scene.expression;
            if (scene.expression !== "") {
                property.expressionEnabled = true;
                property.valueAtTime(scene.time, false);
                if (property.expressionError) throw new Error(property.expressionError);
            }
        } catch (expressionFailure) {
            try {
                property.expression = previous;
                if (previous !== "") property.expressionEnabled = wasEnabled;

            } catch (rollbackFailure) {
                throw new Error(String(expressionFailure) + " Rollback failed: " + String(rollbackFailure));
            }
            throw new Error(String(expressionFailure) + " Previous expression restored.");
        }
        result = {status:"completed",compId:comp.id,layerId:layer.id,matchName:property.matchName,
            expression:property.expression,enabled:property.expressionEnabled,keyframes:property.numKeys,
            evaluatedValue:property.valueAtTime(scene.time,false), validationTime:scene.time,validationScope:"Single sample; render review required for timeline-dependent errors."};
    } catch (error) {
        result = {status:"error",message:String(error)};
    } finally {
        if (undoOpen) app.endUndoGroup();
    }
    writeMotionReceipt(result);
})();
