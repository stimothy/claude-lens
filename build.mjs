// Builds every package, as npm run build, and keeps which source the build was made from. The command claude-lens compares
// that with the source as it is, as docs/design/0014-command-line.md explains.

import { spawnSync } from "node:child_process";
import console from "node:console";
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
  // The packages after the one that failed are built all the same, so the line above this one can tell of a success.
  console.error("The build has failed. The lines above that begin with npm error name the package.");
  process.exitCode = 1;
}
