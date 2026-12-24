import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";

const PROGRAM = join(import.meta.dirname, "load-built-entries.mjs");

let project;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "claude-lens-built-entries-"));
});

afterEach(() => {
  rmSync(project, { recursive: true });
});

test("every built entry file of every package is loaded", async () => {
  write("packages/server/dist/pricing/index.js", 'console.log("The server ran.");');
  write("packages/cli/dist/index.js", 'console.log("The command line ran.");');

  const output = await loadBuiltEntries();

  expect(output).toContain("The server ran.");
  expect(output).toContain("The command line ran.");
});

test("an entry file that needs a module with an await outside a function is refused", async () => {
  write("packages/server/dist/pricing/slow.mjs", "await Promise.resolve();");
  write("packages/server/dist/pricing/index.js", 'require("./slow.mjs");');

  await expect(loadBuiltEntries()).rejects.toThrow("ERR_REQUIRE_ASYNC_MODULE");
});

test("a build without an entry file is refused", async () => {
  write("packages/server/dist/pricing/call-cost.js", "");

  await expect(loadBuiltEntries()).rejects.toThrow("no built entry file");
});

function write(file, content) {
  mkdirSync(dirname(join(project, file)), { recursive: true });
  writeFileSync(join(project, file), content);
}

async function loadBuiltEntries() {
  const { stdout } = await promisify(execFile)(process.execPath, [PROGRAM], { cwd: project });

  return stdout;
}
