# Motion tools

`motion_docs_search` searches a checked-in index of 206 articles linked from
Adobe's After Effects desktop guide. `motion_stylize_effects` searches the
15 first-party effects in [effects.md](effects.md), with intended use and AE
27.0 match names. Verify the match name against the installed host. Refresh
the index from the repository root with
`python -m pip install -r scripts/requirements-docs.txt` and
`python scripts/scrape-adobe-ae-docs.py`.

These tools are registered by the root MCP server. Install everything with
`npm install` or `npm ci` at the repository root. To run this server
separately, use `node motion/mcp/server.cjs`.

See the root README for setup and the available tool families. The JSX transport
uses the open After Effects project. Set `AE_MOTION_AFTERFX` to the executable
path if the Windows default does not match your installation. Enable script
file access in After Effects. Check a submitted job before retrying it.

Icon catalogs include Lucide, Phosphor and Tabler. License notices are in
`licenses`. Native shape import rejects unsupported SVG features. Expression
validation checks one sample time.

From the repository root, run `node --test motion/tests/icons.test.cjs`,
`node motion/tests/queue-integration.cjs motion` and
`node motion/tests/upstream-integration.cjs` after building the root server.

REA is installed with the motion dependencies. Use `motion_rea_status`,
`motion_rea_tools`, and `motion_rea_call` through this server. See the root
REA integration guide for provider limits.
