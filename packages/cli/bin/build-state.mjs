// Tells whether what is built fits the source. docs/design/0014-command-line.md explains it. The build saves the hash of
// the source that it was made from, and the launcher of the command works the hash out again every time.

import { createHash } from "node:crypto";
import { readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Beside the packages, because each of them removes its folder dist/ when it is built. Git ignores it.
const SAVED_HASH = ".build-hash";
// What stands outside the packages and changes what is built.
const ROOT_FILES = ["package-lock.json", "tsconfig.base.json"];
const LEFT_OUT_FOLDERS = ["dist", "node_modules"];
// These are never built.
const TEST = /\.(?:test|stories|test-helper)\.[^.]+$/;

/**
 * Works out a hash over the names and the contents of the files that the build is made from.
 *
 * @param {string} project - The folder of the project.
 * @returns {string} The hash, which is the same for the same files, wherever the project stands.
 * @throws {Error} If a file or a folder cannot be read.
 */
export function hashOfSources(project) {
  const hash = createHash("sha256");
  // The order in which a system lists its files says nothing about them.
  for (const file of [...ROOT_FILES, ...sourcesIn(project, "packages")].sort()) {
    const content = readFileSync(join(project, file));
    hash.update(`${file}\n${content.length}\n`).update(content);
  }

  return hash.digest("hex");
}

/**
 * Forgets the last build, so that one that is cut short counts as missing.
 *
 * @param {string} project - The folder of the project.
 */
export function forgetBuild(project) {
  rmSync(join(project, SAVED_HASH), { force: true });
}

/**
 * Keeps which source the build was made from. It comes last, once everything is built.
 *
 * @param {string} project - The folder of the project.
 * @param {string} hash - The hash of the source from before the build, so that a change made meanwhile shows.
 */
export function saveBuild(project, hash) {
  writeFileSync(join(project, SAVED_HASH), `${hash}\n`);
}

/**
 * Compares the source with the one that the build was made from.
 *
 * @param {string} project - The folder of the project.
 * @returns {"fresh" | "missing" | "stale"} Whether the build fits the source, there is no whole build, or the source has
 * changed since.
 * @throws {Error} If the source or the saved hash cannot be read.
 */
export function buildStateOf(project) {
  let saved;
  try {
    saved = readFileSync(join(project, SAVED_HASH), "utf8").trim();
  } catch (error) {
    if (error.code === "ENOENT") {
      return "missing";
    }

    throw error;
  }

  return saved === hashOfSources(project) ? "fresh" : "stale";
}

function sourcesIn(project, folder) {
  return readdirSync(join(project, folder), { withFileTypes: true }).flatMap((entry) => {
    const path = `${folder}/${entry.name}`;
    if (entry.name.startsWith(".")) {
      return [];
    }
    if (entry.isDirectory()) {
      return LEFT_OUT_FOLDERS.includes(entry.name) ? [] : sourcesIn(project, path);
    }

    // A link and anything else that is no file is left out, because it can lead anywhere.
    return entry.isFile() && !TEST.test(entry.name) ? [path] : [];
  });
}
