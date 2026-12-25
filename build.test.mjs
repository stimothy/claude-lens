import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";

import { buildStateOf } from "./packages/cli/bin/build-state.mjs";

const PROGRAM = join(import.meta.dirname, "build.mjs");
// Stands in for npm. It writes down how it was called and whether the last build counted then.
const KEEP_CALL = `
const { existsSync, writeFileSync } = require("node:fs");
writeFileSync("call.json", JSON.stringify([process.argv.slice(2), existsSync(".build-hash")]));`;

// The program starts here and not in a test, because a test has a time limit that a busy machine can exceed.
const good = buildWith(KEEP_CALL);
const failed = buildWith("process.exit(3);");
const changedMeanwhile = buildWith('require("node:fs").writeFileSync("packages/new.ts", "");');
const withoutNpm = buildWith(undefined);

test("every package is built, and the last build counts for nothing until all of them are", () => {
  expect(good).toEqual({
    status: 0,
    state: "fresh",
    call: [["run", "build", "--workspaces"], false],
  });
});

test("a build that fails counts as none", () => {
  expect(failed).toMatchObject({ status: 1, state: "missing" });
});

test("a file that changes while the packages are built makes the build an old one", () => {
  expect(changedMeanwhile).toMatchObject({ status: 0, state: "stale" });
});

test("a build outside of npm is refused before it forgets the last one", () => {
  expect(withoutNpm).toMatchObject({ status: 1, state: "stale" });
});

function buildWith(npm) {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-build-"));
  try {
    mkdirSync(join(project, "packages"));
    for (const file of ["package-lock.json", "tsconfig.base.json"]) {
      writeFileSync(join(project, file), "{}");
    }
    writeFileSync(join(project, ".build-hash"), "of an earlier build");
    const npmFile = join(project, "npm.cjs");
    writeFileSync(npmFile, npm ?? "");
    const { status } = spawnSync(process.execPath, [PROGRAM], {
      cwd: project,
      env: { ...process.env, npm_execpath: npm === undefined ? undefined : npmFile },
      timeout: 120_000,
      killSignal: "SIGKILL",
    });
    const call = join(project, "call.json");

    return {
      status,
      state: buildStateOf(project),
      call: existsSync(call) ? JSON.parse(readFileSync(call, "utf8")) : undefined,
    };
  } finally {
    rmSync(project, { recursive: true });
  }
}
