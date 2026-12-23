# MCP usage

Install dependencies with `npm ci` from the repository root. Configure your MCP client to launch `node` with the absolute path to `build/index.js`. See the [repository README](../../README.md) for configuration.

## Start the AE queue bridge

In After Effects, enable scripting file access in preferences, then choose **File → Scripts → Run Script File** and select `motion-queue-bridge.jsx`. Click **Start** with the same queue folder used by the MCP server. The default is `mcp/queue`. Keep the panel open and restart the MCP client after updating the server.

The bridge processes one job at a time without launching AfterFX.exe for each request. If a crash leaves a `*.bridge-running.jsx` file, inspect the project for partial changes and move that file out of the queue before restarting the bridge. Check job status before retrying. Set `AE_MOTION_QUEUE` to override the queue path and select that same folder in the panel.

## After Effects

Call `motion_ae_inspect` with `section` set to `project`, `composition`, `properties` or `effects`. Use the returned IDs and property paths for edits. Reinspect after changing the order of effects or properties.

- `motion_scene_submit` with `host: "jsx"` creates a composition in the open project.
- `motion_ae_set_property` edits supported values and timed keyframes.
- `motion_ae_set_expression` applies or clears expressions. Validation samples one time.
- `motion_ae_add_effect` adds an installed effect by match name.
- `motion_ae_preview_frame` renders a PNG review frame.
- `motion_scene_status` checks pending jobs. Check status before retrying.

## Knowledge and assets

- `motion_docs_search` searches Adobe help titles and headings.
- `motion_stylize_effects` provides Stylize guidance from [effects.md](effects.md).
- `motion_effects_search` searches 74 curated entries by visual cue, name or category. Confirm match names with `motion_ae_inspect` before applying effects.
- `motion_effect_guide` searches practical effect notes. Confirm availability with the live inspector.
- Icon tools search pinned catalogs and import supported SVG paths as editable shapes. License notices are in `licenses/`.
- REA tools start on demand. Some REA methods require additional native providers.

## Optional UXP queue

The UXP panel in `../plugin/Test-tgffxe` can process UXP scene requests. Use one panel per queue.

The bridge does not open or save projects.

## Documentation index

The checked-in Adobe help index stores titles, headings and links. Refresh it from the repository root with `python -m pip install -r scripts/requirements-docs.txt` followed by `python scripts/scrape-adobe-ae-docs.py`.

Run `node --test motion/tests/bridge-and-guides.test.cjs motion/tests/video-reference.test.cjs` from the repository root for bridge and guide checks. These tests do not edit After Effects.

## Video references

Install yt-dlp, FFmpeg and ffprobe and make them available on PATH. Node.js 24 is recommended. For YouTube, use a current yt-dlp installation with its supported JavaScript components. You can set `AE_MOTION_YTDLP`, `AE_MOTION_FFMPEG` and `AE_MOTION_FFPROBE` to executable paths. Set `AE_MOTION_REFERENCE_DIR` to change the local reference storage folder.

1. Ask the agent to recreate an authorized YouTube or Vimeo video. Call `motion_video_reference` with the URL and `authorized: true`. Videos must be at most 120 seconds.
2. Poll `motion_video_reference_review` with the returned ID. Once ready, it returns timestamped JPEG frames, scene cuts, approximate palette and pixel-change measurements. The downloaded video and frames remain in the local job directory. Jobs interrupted by a server restart must be started again.
3. Have a vision-capable agent study the frames and source video, identify typography, timing, lighting, easing and transitions, and plan editable layers. Inspect installed effects with `motion_ae_inspect`, build with the scene and editing tools, then compare `motion_ae_preview_frame` renders and refine.

REA remains available for investigating software behavior. The agent interprets the visual reference and chooses AE operations. The server does not automatically generate a finished recreation or guarantee exact fidelity. Use assets you have permission to use. Supported URLs are direct YouTube and Vimeo links.
