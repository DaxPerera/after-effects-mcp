(function inspectAfterEffects() {
    function optional(read) {
        try {
            var value = read();
            return value === undefined ? null : value;
        } catch (error) {
            return null;
        }
    }

    function page(rows) {
        return { total:rows.length, offset:scene.offset, entries:rows.slice(scene.offset, scene.offset + scene.limit) };
    }

    function findComp(id) {
        for (var i = 1; i <= app.project.numItems; i++) {
            var item = app.project.item(i);
            if (item instanceof CompItem && item.id === id) return item;
        }
        throw new Error("Composition ID was not found in the open project.");
    }

    function compositionRow(comp) {
        return { id:comp.id, name:comp.name, width:comp.width, height:comp.height,
            duration:comp.duration, fps:comp.frameRate, layerCount:comp.numLayers };
    }

    function properties(comp) {
        var target;
        for (var l = 1; l <= comp.numLayers; l++) {
            var layer = comp.layer(l);
            if (layer.id === scene.layerId) { target = layer; break; }
        }
        if (!target) throw new Error("Layer ID was not found in that composition.");
        var group = target;
        for (var j = 0; j < scene.path.length; j++) {
            group = group.property(scene.path[j]);
            if (!group) throw new Error("Property path was not found on the layer.");
        }
        if (group.propertyType === PropertyType.PROPERTY) throw new Error("Property path must target a group.");
        var count = group.numProperties;
        var entries = [];
        // Some named layer groups are accessible through match name only.
        var names = group === target && !scene.path.length ?
            ["ADBE Transform Group", "ADBE Text Properties", "ADBE Root Vectors Group",
             "ADBE Effect Parade", "ADBE Mask Parade", "ADBE Audio Group",
             "ADBE Camera Options Group", "ADBE Light Options Group", "ADBE Material Options Group"] : [];
        var indexedMatches = {};
        function describe(property, segment) {
            var leaf = property.propertyType === PropertyType.PROPERTY;
            var row = { name:property.name, matchName:property.matchName,
                path:scene.path.concat([segment]), kind:leaf ? "value" : "group" };
            if (leaf) {
                row.valueType = optional(function () { return String(property.propertyValueType); });
                row.canKeyframe = optional(function () { return property.canVaryOverTime; });
                row.canSetExpression = optional(function () { return property.canSetExpression; });
                row.expression = optional(function () { return property.canSetExpression ? property.expression : null; });
                row.expressionEnabled = optional(function () { return property.canSetExpression ? property.expressionEnabled : null; });
                row.expressionError = optional(function () { return property.canSetExpression ? property.expressionError : null; });
                row.keyframes = optional(function () { return property.numKeys; });
                row.value = optional(function () {
                    var v = property.value;
                    if (v instanceof Array || typeof v === "number" || typeof v === "boolean" || typeof v === "string") return v;
                    return null;
                });
            } else {
                row.propertyCount = property.numProperties;
            }
            return row;
        }
        for (var i = 1; i <= count; i++) {
            var property = group.property(i);
            if (!property) continue;
            indexedMatches[property.matchName] = true;
            entries.push(describe(property, i));
        }
        for (var n = 0; n < names.length; n++) {
            var name = names[n];
            if (indexedMatches[name]) continue;
            var named = optional(function () { return group.property(name); });
            if (named) entries.push(describe(named, name));
        }
        return { composition:compositionRow(comp), layer:{id:target.id,name:target.name}, properties:page(entries) };
    }

    var result;
    try {
        var rows = [];
        var data;
        if (scene.section === "effects") {
            var effects = app.effects;
            var query = scene.query.toLowerCase();
            for (var e = 0; e < effects.length; e++) {
                var effect = effects[e];
                var row = { name:effect.displayName, matchName:effect.matchName, category:effect.category, version:effect.version };
                if (!query || (row.name + " " + row.matchName + " " + row.category).toLowerCase().indexOf(query) >= 0) rows.push(row);
            }
            data = { effects:page(rows) };
        } else if (scene.section === "composition") {
            var comp = findComp(scene.compId);
            for (var l = 1; l <= comp.numLayers; l++) {
                var layer = comp.layer(l);
                rows.push({ id:layer.id, index:layer.index, name:layer.name, type:layer.matchName,
                    enabled:layer.enabled, locked:layer.locked, inPoint:layer.inPoint, outPoint:layer.outPoint });
            }
            data = { composition:compositionRow(comp), layers:page(rows) };
        } else if (scene.section === "properties") {
            data = properties(findComp(scene.compId));
        } else {
            var project = app.project;
            for (var i = 1; i <= project.numItems; i++) {
                var item = project.item(i);
                if (item instanceof CompItem) rows.push(compositionRow(item));
            }
            data = {
                host:{version:app.version},
                project:{name:project.file ? project.file.name : "Untitled",
                    itemCount:project.numItems, bitsPerChannel:project.bitsPerChannel,
                    workingSpace:optional(function () { return project.workingSpace; }),
                    gpuMode:optional(function () { return String(project.gpuAccelType); }) },
                renderQueue:{itemCount:project.renderQueue.numItems, rendering:project.renderQueue.rendering},
                compositions:page(rows)
            };
        }
        result = { status:"completed", section:scene.section, data:data };
    } catch (error) {
        result = { status:"error", message:String(error) };
    }
    writeMotionReceipt(result);
})();
