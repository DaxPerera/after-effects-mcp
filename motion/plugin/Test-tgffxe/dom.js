/*************************************************************************
 * ADOBE CONFIDENTIAL
 * ___________________
 *
 * Copyright 2026 Adobe
 * All Rights Reserved.
 *
 * NOTICE: Adobe permits you to use, modify, and distribute this file in
 * accordance with the terms of the Adobe license agreement accompanying
 * it. If you have received this file from a source other than Adobe,
 * then your use, modification, or distribution of it requires the prior
 * written permission of Adobe.
 **************************************************************************/

/*
 * Reads the After Effects DOM and describes it as a flat list of entries.
 * index.js displays them; this file never touches the panel's HTML.
 *
 * THE SMALLEST EXAMPLE
 *
 *   const ae = require("aftereffects");
 *   const project = ae.app.project;
 *   console.log(ae.app.appName, project.numItems);
 *
 * Everything below is that idea repeated down the tree:
 *
 *   ae.app
 *   └─ .project
 *      └─ .rootFolder                     folders and compositions
 *         └─ .item(1)                     (items nest inside folders)
 *            └─ .layer(1)                 compositions only
 *               └─ .property(1)           groups contain more properties
 *                  └─ .property(1)
 *
 * Collections are numbered from 1, not 0. A composition's markers are read
 * with .markerProperty.
 *
 * Only names and match names are read. Property values are never touched, so
 * walking the tree cannot change the project.
 *
 * ADDING MORE OUTPUT
 *
 * Find the walk function for the thing you care about and yield another
 * entry from it. For example, to show a layer's source name, add a
 * createEntry(...) call inside walkLayer.
 */

// The panel stops showing entries after this many.
const MAX_ENTRIES = 500;

// The app line is depth 0 and every level below it adds one. Anything deeper
// than this is replaced by a "TRUNCATED" warning.
const MAX_DEPTH = 50;

// After Effects collections (items, layers, properties) are numbered from 1.
const FIRST_INDEX = 1;

// ---------------------------------------------------------------------------
// Output entries
// ---------------------------------------------------------------------------

// An entry is one line of output.
//   depth:  how far down the tree this is (0 is the app).
//   text:   what to show.
//   type:   what the line describes, used for color. One of "app", "project",
//           "detail", "item", "layer", "group", "property" or "message".
//   access: the code that reads this from its parent, such as
//           "comp.layer(2)". Shown dimmed next to the text.
//   kind:   "info", "warning" or "error".
function createEntry({ depth, text, type, access = "", kind = "info" }) {
  return { depth, text, type, access, kind };
}

function createWarningEntry(depth, text) {
  return createEntry({
    depth,
    text: `TRUNCATED: ${text}`,
    type: "message",
    kind: "warning",
  });
}

function createErrorEntry(depth, whatWeWereReading, error) {
  return createEntry({
    depth,
    text: `ERROR: ${whatWeWereReading}: ${String(error)}`,
    type: "message",
    kind: "error",
  });
}

// ---------------------------------------------------------------------------
// Helpers
// ---------------------------------------------------------------------------

// Read a "how many children" value from the host, such as numLayers. A bad
// value would make our loops misbehave, so fail loudly instead.
function readCount(owner, propertyName) {
  const count = owner[propertyName];
  if (!Number.isInteger(count) || count < 0) {
    throw new Error(`Invalid ${propertyName} returned by the host`);
  }
  return count;
}

// Run a walk and turn any exception into an error entry, so one unreadable
// item doesn't stop its siblings from being listed.
function* reportErrors(depth, whatWeWereReading, walk) {
  try {
    yield* walk();
  } catch (error) {
    yield createErrorEntry(depth, whatWeWereReading, error);
  }
}

// ---------------------------------------------------------------------------
// Properties
// ---------------------------------------------------------------------------

function isPropertyGroup(ae, property) {
  return (
    property.propertyType === ae.PropertyType.INDEXED_GROUP ||
    property.propertyType === ae.PropertyType.NAMED_GROUP
  );
}

// List one property. If it's a group (like Transform or Effects), list
// everything inside it too.
function* walkProperty(ae, property, depth, access) {
  if (!property) {
    throw new Error("The host returned no property");
  }
  const isGroup = isPropertyGroup(ae, property);
  if (!isGroup && property.propertyType !== ae.PropertyType.PROPERTY) {
    throw new Error(`Unrecognized property type: ${property.propertyType}`);
  }

  const label = isGroup ? "Group" : "Property";
  yield createEntry({
    depth,
    text: `${label}: ${property.name} [${property.matchName}]`,
    type: isGroup ? "group" : "property",
    access,
  });

  if (isGroup) {
    yield* walkPropertyChildren(ae, property, "group", depth + 1);
  }
}

// List every property inside a layer or property group. `parentName` is only
// used to describe how each property is reached, e.g. "layer.property(1)".
function* walkPropertyChildren(ae, parent, parentName, depth) {
  const count = readCount(parent, "numProperties");
  if (count > 0 && depth > MAX_DEPTH) {
    yield createWarningEntry(depth, "property depth limit reached.");
    return;
  }
  for (let index = FIRST_INDEX; index <= count; index++) {
    yield* reportErrors(depth, `reading property ${index}`, () =>
      walkProperty(
        ae,
        parent.property(index),
        depth,
        `${parentName}.property(${index})`,
      ),
    );
  }
}

// ---------------------------------------------------------------------------
// Compositions and layers
// ---------------------------------------------------------------------------

function* walkLayer(ae, layer, layerIndex, depth) {
  yield createEntry({
    depth,
    text: `Layer ${layerIndex}: ${layer.name}`,
    type: "layer",
    access: `comp.layer(${layerIndex})`,
  });
  yield* walkPropertyChildren(ae, layer, "layer", depth + 1);
}

// List every layer in a composition, then the composition's own markers.
function* walkComposition(ae, composition, depth) {
  const layerCount = readCount(composition, "numLayers");
  const layerDepth = depth + 1;
  // A layer's properties sit two levels below the composition, so stop here if
  // there's no room for them.
  if (layerCount > 0 && depth + 2 > MAX_DEPTH) {
    yield createWarningEntry(layerDepth, "layer depth limit reached.");
    return;
  }

  for (let index = FIRST_INDEX; index <= layerCount; index++) {
    yield* reportErrors(layerDepth, `reading layer ${index}`, () =>
      walkLayer(ae, composition.layer(index), index, layerDepth),
    );
  }

  yield* reportErrors(layerDepth, "reading composition markers", function* () {
    const markers = composition.markerProperty;
    if (markers) {
      yield* walkProperty(ae, markers, layerDepth, "comp.markerProperty");
    }
  });
}

// ---------------------------------------------------------------------------
// Project items
// ---------------------------------------------------------------------------

// List every item in a project folder.
function* walkFolderContents(context, folder, depth) {
  const itemCount = readCount(folder, "numItems");
  const itemDepth = depth + 1;
  if (itemCount > 0 && depth === MAX_DEPTH) {
    yield createWarningEntry(itemDepth, "item depth limit reached.");
    return;
  }
  for (let index = FIRST_INDEX; index <= itemCount; index++) {
    yield* reportErrors(itemDepth, `reading item ${index}`, () =>
      walkItem(context, folder.item(index), itemDepth, `folder.item(${index})`),
    );
  }
}

// List one project item, then whatever it contains. Each item is listed once,
// so a folder that (incorrectly) contains itself can't loop forever.
//
// `context` carries what every step needs: { ae, visitedItemIds }.
function* walkItem(context, item, depth, access) {
  if (!item) {
    throw new Error("The host returned no item");
  }
  if (depth > MAX_DEPTH) {
    yield createWarningEntry(depth, "item depth limit reached.");
    return;
  }
  if (context.visitedItemIds.has(item.id)) {
    throw new Error(`Item ${item.id} was encountered more than once`);
  }
  context.visitedItemIds.add(item.id);

  yield createEntry({
    depth,
    text: `${item.typeName}: ${item.name} (id ${item.id})`,
    type: "item",
    access,
  });

  // Check for methods rather than typeName, which is translated in other
  // languages. Compositions have layer(); folders have item().
  if (typeof item.layer === "function") {
    yield* walkComposition(context.ae, item, depth);
  } else if (typeof item.item === "function") {
    yield* walkFolderContents(context, item, depth);
  }
}

// ---------------------------------------------------------------------------
// Entry point
// ---------------------------------------------------------------------------

// Describe the app and the open project, one entry at a time. This is a
// generator so the caller can stop reading whenever it has enough.
//
// `ae` is the module returned by require("aftereffects").
function* walkDOM(ae) {
  const context = { ae, visitedItemIds: new Set() };

  yield* reportErrors(0, "reading the application/project tree", function* () {
    const app = ae.app;
    if (!app) {
      throw new Error("After Effects application is unavailable");
    }
    yield createEntry({
      depth: 0,
      text: `App: ${app.appName} ${app.version} (build ${app.buildNumber})`,
      type: "app",
      access: "ae.app",
    });

    const project = app.project;
    if (!project) {
      yield createEntry({ depth: 1, text: "No open project.", type: "detail" });
      return;
    }
    yield createEntry({
      depth: 1,
      text: `Project: ${project.file || "Untitled (not saved)"}`,
      type: "project",
      access: "app.project",
    });
    yield createEntry({
      depth: 2,
      text: `Project items: ${project.numItems}`,
      type: "detail",
      access: "project.numItems",
    });
    const activeItem = project.activeItem;
    yield createEntry({
      depth: 2,
      text: `Active item: ${activeItem ? activeItem.name : "None"}`,
      type: "detail",
      access: "project.activeItem",
    });

    yield* walkItem(context, project.rootFolder, 2, "project.rootFolder");
  });
}

module.exports = { walkDOM, MAX_ENTRIES };
