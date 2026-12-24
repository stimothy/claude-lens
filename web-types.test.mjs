// Holds the type check of the web app to what docs/design/0010-web-app.md says: its own code runs in a browser, so it
// does not know the types of Node.js, which the stories and the tests bring in.

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { expect, test } from "vitest";

const WEB_APP = join(import.meta.dirname, "packages/web");
const PROGRAM = join(import.meta.dirname, "check-made-up-file.mjs");
const PROJECT = "tsconfig.build.json";

// The compiler runs here and not in a test or a hook, because these have a time limit that a busy machine can exceed. It
// is a program of its own, because measuring the coverage of the tests would slow it down many times.
const { messages, files } = await resultOf(
  "src/made-up.ts",
  "document.title; process.cwd(); Buffer.from([]); __dirname;",
);

test("the type check covers the web app's own code without its stories and tests", () => {
  const { scripts } = JSON.parse(readFileSync(join(WEB_APP, "package.json"), "utf8"));

  expect(scripts.typecheck).toBe(`tsc --project tsconfig.json && tsc --project ${PROJECT}`);
});

test("the web app's own code knows the types of the browser and not those of Node.js", () => {
  expect(messages).toEqual([
    expect.stringContaining("'process'"),
    expect.stringContaining("'Buffer'"),
    expect.stringContaining("'__dirname'"),
  ]);
});

test("nothing that the web app's own code loads brings in the types of Node.js", () => {
  expect(files).toContainEqual(expect.stringContaining("/packages/web/src/main.tsx"));
  expect(files.filter((file) => file.includes("/@types/node/"))).toEqual([]);
});

async function resultOf(file, code) {
  const { stdout } = await promisify(execFile)(process.execPath, [PROGRAM, join(WEB_APP, PROJECT), file, code]);

  return JSON.parse(stdout);
}
