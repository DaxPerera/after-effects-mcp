# Motion tools

These tools are registered by the root MCP server. Install dependencies with
`npm ci --prefix motion/mcp` from the repository root. To run this server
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
