# After Effects MCP

An MCP server for Adobe After Effects with editable motion graphics tools and the original bridge tools.

## Setup

Use Windows, After Effects and Node.js 24. From the repository root run

```powershell
npm ci
```

The install step builds the server and installs the motion dependencies. Configure your MCP client to launch `node` with the absolute path to `build/index.js`. The checked-in `.mcp.json` uses a path relative to the repository root.

```json
{
  "mcpServers": {
    "AfterEffectsMCP": {
      "command": "node",
      "args": ["C:\\path\\to\\after-effects-mcp\\build\\index.js"]
    }
  }
}
```

Keep the `motion` directory alongside `build`. You can run `npm start` from the root for a local stdio server. An MCP client normally starts the server itself.

## Connect After Effects

1. Enable scripting file access in After Effects preferences.
2. Choose **File → Scripts → Run Script File** and select `motion/mcp/motion-queue-bridge.jsx`.
3. Click **Start** and keep the panel open. The default queue is `motion/mcp/queue`. If `AE_MOTION_QUEUE` is set, choose the same folder in the panel.
4. Call `motion_ae_inspect` with `{"section":"project"}` to verify the open project.

The bridge processes one job at a time. Check `motion_scene_status` before retrying. If an interrupted job leaves a `*.bridge-running.jsx` file, inspect the project for partial changes and move the file out of the queue before restarting the bridge. Save the project in AE when ready. The motion tools do not open or save projects.

## Motion tools

- Build editable scenes with `motion_scene_submit` and `host: "jsx"`.
- Inspect compositions, properties and installed effects with `motion_ae_inspect`.
- Edit supported properties and keyframes, apply expressions and add effects.
- Import supported icons as native shapes and render PNG previews.
- Search 74 curated effect notes with `motion_effects_search` and Adobe help headings with `motion_docs_search`. Confirm effect match names in the live host.
- Analyze authorized YouTube or Vimeo references with `motion_video_reference` and `motion_video_reference_review`. Install yt-dlp, FFmpeg and ffprobe first. A vision-capable agent interprets the returned frames and plans the recreation.
- Discover optional REA tools with `motion_rea_tools`. Some methods need additional native providers.

See [motion tool usage](motion/mcp/README.md), [effect guidance](motion/mcp/effects.md) and [REA integration](docs/rea-integration.md).

## Original bridge compatibility

Original tools remain available for existing clients. They use the separate MCP Bridge Auto panel installed by `npm run install-bridge` after building. That installer writes to the After Effects ScriptUI Panels directory and may require administrator access. Open the panel from the Window menu. The motion queue bridge does not require this installer.

## Verification

```powershell
npm run build
node --test motion/tests/icons.test.cjs motion/tests/reference.test.cjs motion/tests/bridge-and-guides.test.cjs motion/tests/video-reference.test.cjs
node motion/tests/queue-integration.cjs motion
node motion/tests/video-reference-media-check.cjs
```

The media check requires FFmpeg and uses a simulated download. Live editing can change the open project. Use a test project for live checks.
