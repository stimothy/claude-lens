// Builds every package, as npm run build, and keeps which source the build was made from. The command claude-lens compares
// that with the source as it is, as docs/design/0014-command-line.md explains.

import { spawnSync } from "node:child_process";
import process from "node:process";

import { forgetBuild, hashOfSources, saveBuild } from "./packages/cli/bin/build-state.mjs";

const npm = process.env.npm_execpath;
if (npm === undefined) {
  throw new Error("Run this as npm run build.");
}

const project = process.cwd();
forgetBuild(project);
const hash = hashOfSources(project);
const { status } = spawnSync(process.execPath, [npm, "run", "build", "--workspaces"], { stdio: "inherit" });
if (status === 0) {
  saveBuild(project, hash);
} else {
  process.exitCode = 1;
}
