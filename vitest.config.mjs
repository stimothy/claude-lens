import { globSync } from "node:fs";
import { dirname } from "node:path";
import { defineConfig } from "vitest/config";

const TESTS = "packages/*/src/**/*.test.{ts,tsx}";
const INTEGRATION_TESTS = "packages/*/src/**/*.integration.test.{ts,tsx}";
// What stands at the root has logic of its own, such as the import boundaries and the check of the build, and so tests
// of its own.
const ROOT_TESTS = "*.test.mjs";
const TEST_HELPERS = "packages/*/src/**/*.test-helper.{ts,tsx}";

const MINIMUM_LINE_COVERAGE = 80;

// Every package is found by its package.json, so a new package is held to the mark without a change here.
const packageFolders = globSync("packages/*/package.json", { cwd: import.meta.dirname })
  .map(dirname)
  .sort();

export default defineConfig({
  test: {
    include: [TESTS, ROOT_TESTS],
    exclude: [INTEGRATION_TESTS],
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{ts,tsx}"],
      exclude: [TESTS, TEST_HELPERS],
      reporter: ["text"],
      thresholds: Object.fromEntries(
        packageFolders.map((folder) => [`${folder}/src/**`, { lines: MINIMUM_LINE_COVERAGE }]),
      ),
    },
  },
});
