# Starter After Effects Plugin

This starter plugin is a good place to get started when developing for After Effects. It does not rely on any frameworks or build steps.

## Load into After Effects

Make sure After Effects is up and running first. First, add the plugin to the "Developer Workspace" in the UXP Developer Tools (UDT) application.

- If you selected "Create Plugin..." earlier, it will already be there with the plugin ID and name you specified.
- Otherwise, click "Add Plugin" and select the `manifest.json` file in the corresponding plugin folder.

Click "Load" in the corresponding workspace entry. Switch over to After Effects, and the plugin's panel will be showing.

## Build Motion Scene

Click **Load Sample**, then **Build Scene**. The panel creates a new 12-second
composition with editable text, shape layers, and position and opacity
keyframes. It leaves source comps alone and groups the scene build into one
Undo step. The application inspector is still available below the builder.

A scene uses JSON with version 1, name, width, height, fps, frames, and layers.
Layers are declared from back to front. Each requires a unique scene id, type
(text or rectangle), position in comp pixels and an RGB color with values 0–1.
Text requires text and fontSize. Rectangles require size. Optional keyframes
use zero-based frame numbers and values under position or opacity.

This panel accepts a pasted scene spec. A design adapter and MCP transport can
submit the same format once connected.
