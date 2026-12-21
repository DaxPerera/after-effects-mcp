# Optional REA integration

[REA](https://github.com/morluto/rea) is a separate MCP server for inspecting
software and recordings. The bundled REA server is reached through the After Effects MCP connection,
so an agent can use its evidence alongside the motion tools.

## Install

Run `npm install` or `npm ci` from the repository root. The install step
fetches the pinned REA package and a compatible Node runtime alongside the
motion tools, then builds the existing server. Configure your MCP client for
`build/index.js` as in the root README. The `motion_rea_status`,
`motion_rea_tools` and `motion_rea_call` tools are available through that
single server connection.

REA starts on the first REA request. Use `motion_rea_tools` to search the
full REA tool catalog and read its input schemas, then `motion_rea_call` to
call an exact tool. Software analysis beyond REA's basic capabilities may need
an external engine such as Ghidra. See the
[REA installation guide](https://github.com/morluto/rea/blob/main/docs/getting-started/installation.md)
for provider requirements.

## Using the two servers

1. Give the agent a specific software artifact you own or are authorized to
   inspect and a question about its behavior. Ask it to cite REA evidence and
   identify gaps.
2. For a visual reference, give the agent the image or recording and ask it to
   describe layout, colors, typography, timing and transitions. REA can help
   investigate software behavior when relevant. It does not automatically
   convert a visual reference into an After Effects project.
3. Ask the agent to inspect the open AE project and installed effects with
   `motion_ae_inspect`, then create editable layers and apply supported edits.
   Review rendered frames with `motion_ae_preview_frame` and refine the result.

Effect discovery reports installed names and versions. It does not provide a
complete explanation of every effect or guarantee that a plugin can be edited
through scripting. Consult Adobe's [effect reference](https://helpx.adobe.com/after-effects/desktop/apply-effects-and-animation-presets/list-of-effects/effects.html)
and the plugin vendor's documentation for settings and examples. Exact visual
matches depend on the reference, fonts, assets and available effects.

## Reference and effect tools

- `motion_reference_view` returns a local PNG or JPEG to a vision-capable
  client. Ask the client to describe the reference and build a matching scene.
- `motion_effect_guide` searches practical notes for common effects.
- `motion_ae_inspect` with section `effects` lists the effects installed in AE.
- `motion_ae_add_effect` adds one effect to an unlocked layer by match name.
  Inspect its returned property path, then use `motion_ae_set_property` to
  adjust supported values. Each call creates a new effect instance.

These tools work with the currently open project. Reference analysis depends
on the client's vision capabilities. The guide covers selected effects and
does not replace the full Adobe or plugin documentation.
