// Holds the type check of the web app to what docs/design/0010-web-app.md says: its own code runs in a browser, so it
// does not know the types of Node.js, which the stories and the tests bring in.

import { execFile } from "node:child_process";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { beforeAll, expect, test } from "vitest";

const WEB_APP = join(import.meta.dirname, "packages/web");
const COMPILER = join(import.meta.dirname, "node_modules/typescript/bin/tsc");
const PROJECT = "tsconfig.build.json";

let files;

beforeAll(async () => {
  files = await filesOf(PROJECT);
});

test("the type check covers the web app's own code without its stories and tests", () => {
  const { scripts } = JSON.parse(readFileSync(join(WEB_APP, "package.json"), "utf8"));

  expect(scripts.typecheck).toBe(`tsc --project tsconfig.json && tsc --project ${PROJECT}`);
});

test("nothing that the web app's own code loads brings in the types of Node.js", () => {
  expect(files).toContainEqual(expect.stringContaining("/packages/web/src/main.tsx"));
  expect(files.filter((file) => file.includes("/@types/node/"))).toEqual([]);
});

// The compiler runs as a program of its own, because measuring the coverage of the tests would slow it down many times.
// It leaves out the types of the browser and of JavaScript itself, which are most of its work and not asked for here.
async function filesOf(project) {
  const options = ["--project", project, "--listFilesOnly", "--noLib", "--lib", "null"];
  const { stdout } = await promisify(execFile)(process.execPath, [COMPILER, ...options], { cwd: WEB_APP });

  return stdout.trim().split("\n");
}
