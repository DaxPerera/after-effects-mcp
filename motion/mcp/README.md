# MCP usage

Install dependencies from this directory with `npm ci`. Configure your MCP client to launch `node` with the absolute path to `server.cjs`. See the [repository README](../../README.md) for configuration.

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
- `motion_effect_guide` searches practical effect notes. Confirm availability with the live inspector.
- Icon tools search pinned catalogs and import supported SVG paths as editable shapes. License notices are in `licenses/`.
- REA tools start on demand. Some REA methods require additional native providers.

## Optional UXP queue

The UXP panel in `../plugin/Test-tgffxe` can process queued scenes. Use one panel per queue. Set `AE_MOTION_QUEUE` to override the default queue folder. The JSX route needs no panel.

Set `AE_MOTION_AFTERFX` to the full path of AfterFX.exe if the default installation path differs. Enable scripting file access in After Effects preferences. The bridge does not open or save projects.

## Documentation index

The checked-in Adobe help index stores titles, headings and links. Refresh it from the repository root with `python -m pip install -r scripts/requirements-docs.txt` followed by `python scripts/scrape-adobe-ae-docs.py`.
