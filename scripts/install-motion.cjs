const { spawnSync } = require("node:child_process");
const path = require("node:path");
const npmCli = process.env.npm_execpath;
if (!npmCli) throw new Error("Run npm install or npm ci from the repository root.");
const root = path.resolve(__dirname, "..");
for (const args of [["ci","--prefix","motion/mcp"],["run","build"]]) {
  const result = spawnSync(process.execPath,[npmCli,...args],{cwd:root,stdio:"inherit"});
  if (result.error) throw result.error;
  if (result.status !== 0) process.exit(result.status || 1);
}
