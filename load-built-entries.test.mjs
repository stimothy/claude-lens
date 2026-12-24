import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const PROGRAM = join(import.meta.dirname, "load-built-entries.mjs");

// The program starts three times, which happens here and not in a test, because a test has a time limit that a busy
// machine can exceed.
const withTwoEntries = await runWith({
  "packages/server/dist/pricing/index.js": 'console.log("The server ran.");',
  "packages/cli/dist/index.js": 'console.log("The command line ran.");',
});
const withLateModule = await runWith({
  "packages/server/dist/pricing/slow.mjs": "await Promise.resolve();",
  "packages/server/dist/pricing/index.js": 'require("./slow.mjs");',
});
const withoutEntry = await runWith({ "packages/server/dist/pricing/call-cost.js": "" });

test("every built entry file of every package is loaded", () => {
  expect(withTwoEntries).toEqual({ failed: false, output: expect.stringContaining("The server ran.") });
  expect(withTwoEntries.output).toContain("The command line ran.");
});

test("an entry file that needs a module with an await outside a function is refused", () => {
  expect(withLateModule).toEqual({ failed: true, output: expect.stringContaining("ERR_REQUIRE_ASYNC_MODULE") });
});

test("a build without an entry file is refused", () => {
  expect(withoutEntry).toEqual({ failed: true, output: expect.stringContaining("no built entry file") });
});

// Says whether the program ended with an error, because only that makes npm run test:build fail, and what it said.
async function runWith(files) {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-built-entries-"));

  try {
    for (const [file, content] of Object.entries(files)) {
      mkdirSync(dirname(join(project, file)), { recursive: true });
      writeFileSync(join(project, file), content);
    }

    return await promisify(execFile)(process.execPath, [PROGRAM], { cwd: project }).then(
      ({ stdout }) => ({ failed: false, output: stdout }),
      (error) => ({ failed: true, output: error.message }),
    );
  } finally {
    rmSync(project, { recursive: true });
  }
}
