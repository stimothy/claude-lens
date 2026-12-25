// Loads the built command line and runs it. This is no part of what is built, because it has to say so when nothing is,
// and because an old build could not tell that it is old. docs/design/0014-command-line.md explains it.

import console from "node:console";
import { createRequire } from "node:module";
import { dirname, join, sep } from "node:path";
import process from "node:process";
import { fileURLToPath } from "node:url";

import { buildStateOf } from "./build-state.mjs";

const BUILD_COMMAND = "npm ci --ignore-scripts && npm run build";
const PROJECT = join(dirname(fileURLToPath(import.meta.url)), "../../..");
const PACKAGES = join(PROJECT, "packages") + sep;
const LINKS = join(PROJECT, "node_modules/@claude-lens") + sep;

// Holds until the command has ended with a code of its own, so that one which never comes to its end does not count as
// done.
process.exitCode = 1;
await run();

async function run() {
  const state = buildState();
  const command = state === "missing" ? null : loadCommand(state);
  if (command === null) {
    console.error(`claude-lens is not built, or its build was cut short. Run this in ${PROJECT}: ${BUILD_COMMAND}`);

    return;
  }
  warnOfOldBuild(state);
  await command.main(process.argv.slice(2));
}

function buildState() {
  try {
    return buildStateOf(PROJECT);
  } catch {
    // Not knowing is no reason to keep the server from running, because the history is only kept while it does.
    console.error(`Whether the build of claude-lens fits its source could not be found out in ${PROJECT}.`);

    return "unknown";
  }
}

// Gives null when a file of the build is missing. Any other error is no matter of the build, and Node.js shows it as it
// is: nothing of a session has been read yet that it could quote. An old build is told before that, because it is the
// likely reason, such as when it needs a package that is no longer installed.
function loadCommand(state) {
  try {
    return createRequire(import.meta.url)("../dist/index.js");
  } catch (error) {
    if (isMissingInBuild(error)) {
      return null;
    }
    warnOfOldBuild(state);

    throw error;
  }
}

// The build consists of the files of the packages, which find each other by a path and through the links of npm.
function isMissingInBuild(error) {
  const [, name] = /^Cannot find (?:module|package) '(.+)'/.exec(error.message) ?? [];
  if (error.code !== "MODULE_NOT_FOUND" || name === undefined) {
    return false;
  }
  const [askedBy = ""] = error.requireStack ?? [];

  return (
    name.startsWith("@claude-lens/") || name.startsWith(LINKS) || (name.startsWith(".") && askedBy.startsWith(PACKAGES))
  );
}

function warnOfOldBuild(state) {
  if (state === "stale") {
    console.error(
      "The source of claude-lens has changed since it was built, so this is the old code. " +
        `Stop claude-lens, and then run this in ${PROJECT}: ${BUILD_COMMAND}`,
    );
  }
}
