import { join } from "node:path";
import { defineConfig } from "vitest/config";

const TESTS = "packages/*/src/**/*.test.{ts,tsx}";
const INTEGRATION_TESTS = "packages/*/src/**/*.integration.test.{ts,tsx}";
// What stands at the root has logic of its own, such as the import boundaries and the check of the build, and so tests
// of its own.
const ROOT_TESTS = "*.test.mjs";
const TEST_HELPERS = "packages/*/src/**/*.test-helper.{ts,tsx}";

export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        test: {
          name: "unit",
          include: [TESTS, ROOT_TESTS],
          exclude: [INTEGRATION_TESTS],
          // A unit test that opens a real database fails, also when it does so through other code.
          alias: { "node:sqlite": join(import.meta.dirname, "vitest.sqlite-stub.mjs") },
        },
      },
      {
        extends: true,
        test: {
          name: "integration",
          include: [INTEGRATION_TESTS],
        },
      },
    ],
    // One kind of test is not held to the coverage mark alone: vitest.coverage.config.mjs holds all of them to it.
    coverage: {
      provider: "v8",
      include: ["packages/*/src/**/*.{ts,tsx}"],
      exclude: [TESTS, TEST_HELPERS],
      reporter: ["text"],
    },
  },
});
