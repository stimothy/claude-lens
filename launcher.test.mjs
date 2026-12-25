// Tests what stands between the command on the path and the built command line, as docs/design/0014-command-line.md
// describes it.

import { spawnSync } from "node:child_process";
import { cpSync, mkdirSync, mkdtempSync, readFileSync, realpathSync, rmSync, statSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";

import { hashOfSources, saveBuild } from "./packages/cli/bin/build-state.mjs";
import { isSupported, NEEDED_NODE_IN_WORDS } from "./packages/cli/bin/node-version.mjs";

const LAUNCHER = "packages/cli/bin/claude-lens.mjs";
const BUILD_IT = "npm ci --ignore-scripts && npm run build";
const WARNING =
  "The source of claude-lens has changed since it was built, so this is the old code. " +
  `Stop claude-lens, and then run this in <project>: ${BUILD_IT}\n`;
// Tells its words, and ends with a code of its own.
const COMMAND = 'exports.main = async (words) => { console.log(words.join("|")); process.exitCode = 7; };';
const OLD_NODE = 'data:text/javascript,Object.defineProperty(process, "versions", { value: { node: "22.1.0" } });';

// The launcher starts here and not in a test, because a test has a time limit that a busy machine can exceed.
const fresh = run({});
const stale = run({ afterBuild: { "packages/new.ts": "" } });
const staleAndBroken = run({
  afterBuild: { "packages/new.ts": "", "packages/cli/dist/index.js": 'require("zod");' },
});
const staleAndCutShort = run({ afterBuild: { "packages/new.ts": "", "packages/cli/dist/index.js": null } });
const unfinished = run({ command: "exports.main = () => new Promise(() => {});" });
const missing = run({ isBuilt: false });
const uncheckable = run({ afterBuild: { "package-lock.json": null } });
const onOldNode = run({ isBuilt: false, nodeOptions: ["--import", OLD_NODE] });
const failures = Object.fromEntries(
  [
    ["entry file", { "packages/cli/dist/index.js": null }],
    ["file of its own", { "packages/cli/dist/index.js": 'require("./main");' }],
    ["built package", { "packages/cli/dist/index.js": 'require("@claude-lens/server");' }],
    [
      "file of a built package",
      {
        "packages/cli/dist/index.js": 'require("@claude-lens/server");',
        "node_modules/@claude-lens/server/package.json": '{ "exports": "./dist/index.js" }',
      },
    ],
    ["installed package", { "packages/cli/dist/index.js": 'require("zod");' }],
    [
      "file of an installed package",
      {
        "packages/cli/dist/index.js": 'require("zod");',
        "node_modules/zod/index.js": 'require("./missing");',
      },
    ],
    ["valid entry file", { "packages/cli/dist/index.js": 'throw new TypeError("It is broken.");' }],
  ].map(([name, afterBuild]) => [name, run({ afterBuild })]),
);

test("a build that fits is run with the words of the person and ends with its own code", () => {
  expect(fresh).toEqual({ status: 7, output: "start|--port|0\n", errors: "" });
});

test("a command that never comes to its end does not count as done", () => {
  expect(unfinished).toMatchObject({ status: 1, output: "" });
});

test("a build that no longer fits its source is run with a warning", () => {
  expect(stale).toEqual({
    status: 7,
    output: "start|--port|0\n",
    errors: WARNING,
  });
});

test("a build that no longer fits its source and does not load is told to be old before Node.js says what is wrong", () => {
  const { status, output, errors } = staleAndBroken;

  expect({ status, output }).toEqual({ status: 1, output: "" });
  expect(errors.startsWith(WARNING)).toBe(true);
  expect(errors.slice(WARNING.length)).toContain("Cannot find module 'zod'");
});

test("a build that no longer fits its source and lacks a file counts as none, and is not told to be old", () => {
  expect(staleAndCutShort).toEqual(missing);
});

test("a source that cannot be read is told and holds up nothing", () => {
  expect(uncheckable).toEqual({
    status: 7,
    output: "start|--port|0\n",
    errors: "Whether the build of claude-lens fits its source could not be found out in <project>.\n",
  });
});

test("without a build nothing is run", () => {
  expect(missing).toEqual({
    status: 1,
    output: "",
    errors: `claude-lens is not built, or its build was cut short. Run this in <project>: ${BUILD_IT}\n`,
  });
});

test.each(["entry file", "file of its own", "built package", "file of a built package"])(
  "a build without its %s counts as none",
  (name) => {
    expect(failures[name]).toEqual(missing);
  },
);

test.each([
  ["installed package", "Cannot find module 'zod'"],
  ["file of an installed package", "Cannot find module './missing'"],
  ["valid entry file", "It is broken."],
])("a build without its %s fails with what Node.js says", (name, message) => {
  expect(failures[name]).toMatchObject({ status: 1, output: "", errors: expect.stringContaining(message) });
  expect(failures[name].errors).not.toContain("is not built");
  expect(failures[name].errors).not.toContain("the old code");
});

test("an old Node.js is told before anything else", () => {
  expect(onOldNode).toEqual({
    status: 1,
    output: "",
    errors: "claude-lens needs Node.js 24.15 or later, but not 25. This is Node.js 22.1.0.\n",
  });
});

test("the launcher accepts the same Node.js as the project, and says so in words", () => {
  const { engines } = manifestOf(".");
  const [major, minor, next] = /^\^(\d+)\.(\d+)\.0 \|\| >=(\d+)\.0\.0$/.exec(engines.node).slice(1).map(Number);

  const versions = [`${major}.${minor - 1}.9`, `${major}.${minor}.0`, `${next - 1}.99.0`, `${next}.0.0`];

  expect(versions.map(isSupported)).toEqual([false, true, false, true]);
  expect(NEEDED_NODE_IN_WORDS).toBe(`Node.js ${major}.${minor} or later, but not ${next - 1}`);
});

test.each([
  ["24.18.0", true],
  ["27.1.0", true],
  ["22.15.0", false],
])("Node.js %s is supported: %s", (version, supported) => {
  expect(isSupported(version)).toBe(supported);
});

// npm ci links the command of the package, which a check runs, and npm link in the checkout that of the project.
test("both packages name the one launcher as the command, and it can be run", () => {
  const files = [".", "packages/cli"].map((folder) => join(folder, manifestOf(folder).bin["claude-lens"]));

  expect(files).toEqual([LAUNCHER, LAUNCHER]);
  expect(statSync(join(import.meta.dirname, LAUNCHER)).mode & 0o111).toBe(0o111);
});

/** Runs the launcher in a made-up project, whose files change after the build as the test says. */
function run({ command = COMMAND, isBuilt = true, afterBuild = {}, nodeOptions = [] }) {
  // The quotation mark can stand in the name of any folder, and Node.js puts the names of files between two of them.
  const project = realpathSync(mkdtempSync(join(tmpdir(), "claude-lens's-launcher-")));
  try {
    cpSync(join(import.meta.dirname, "packages/cli/bin"), join(project, "packages/cli/bin"), { recursive: true });
    write(project, { "package-lock.json": "{}", "tsconfig.base.json": "{}", "packages/cli/dist/index.js": command });
    if (isBuilt) {
      saveBuild(project, hashOfSources(project));
    }
    write(project, afterBuild);
    const { status, stdout, stderr } = spawnSync(
      process.execPath,
      [...nodeOptions, join(project, LAUNCHER), "start", "--port", "0"],
      { encoding: "utf8", timeout: 120_000, killSignal: "SIGKILL" },
    );

    return { status, output: stdout, errors: stderr.replaceAll(project, "<project>") };
  } finally {
    rmSync(project, { recursive: true });
  }
}

/** Writes files, and removes those whose content is null. */
function write(project, files) {
  for (const [file, content] of Object.entries(files)) {
    if (content === null) {
      rmSync(join(project, file));
    } else {
      mkdirSync(dirname(join(project, file)), { recursive: true });
      writeFileSync(join(project, file), content);
    }
  }
}

function manifestOf(folder) {
  return JSON.parse(readFileSync(join(import.meta.dirname, folder, "package.json"), "utf8"));
}
