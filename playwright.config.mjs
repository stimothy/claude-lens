import { defineConfig } from "@playwright/test";

// How long a wait, a click and a navigation may take. The longest wait by design is 30 seconds: on Linux, the server finds
// a new row of a transcript only when it looks through all of them.
const LONGEST_WAIT_IN_MILLISECONDS = 60_000;
const LONGEST_TEST_IN_MILLISECONDS = 180_000;

// The tests of the whole flow, which docs/design/0004-workspace-and-checks.md describes. They run what npm run build made.
export default defineConfig({
  testDir: "end-to-end",
  testMatch: "*.end-to-end.test.ts",
  // Playwright empties this folder at every start.
  outputDir: "test-results",
  forbidOnly: true,
  retries: 0,
  workers: 1,
  timeout: LONGEST_TEST_IN_MILLISECONDS,
  expect: { timeout: LONGEST_WAIT_IN_MILLISECONDS },
  // Tells how long each step took, because a wait that grows shows there before a test fails.
  reporter: [["list", { printSteps: true }]],
  use: {
    browserName: "chromium",
    actionTimeout: LONGEST_WAIT_IN_MILLISECONDS,
    navigationTimeout: LONGEST_WAIT_IN_MILLISECONDS,
    locale: "en-US",
    timezoneId: "UTC",
  },
});
