#!/usr/bin/env node
// The command claude-lens. It only looks whether this Node.js can run the tool, and leaves the rest to run-build.mjs. An
// old Node.js has to understand this file and node-version.mjs, or it could not say which one is needed. The linter
// therefore refuses newer syntax here. docs/design/0014-command-line.md explains it.

// Without "node:", which the oldest of them do not know.
import console from "console";
import process from "process";

import { isSupported, NEEDED_NODE_IN_WORDS } from "./node-version.mjs";

if (isSupported(process.versions.node)) {
  import("./run-build.mjs");
} else {
  console.error(`claude-lens needs ${NEEDED_NODE_IN_WORDS}. This is Node.js ${process.versions.node}.`);
  process.exitCode = 1;
}
