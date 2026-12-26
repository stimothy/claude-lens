import { storybookTest } from "@storybook/addon-vitest/vitest-plugin";
import { playwright } from "@vitest/browser-playwright";
import { join } from "node:path";
import { defineConfig } from "vitest/config";

import configuration from "./vitest.config.mjs";

// What the browser loads of the installed packages. Left to itself, Vite finds these while the tests run and then loads
// the page anew, which breaks the tests of a first run only. noDiscovery stops that, so a package that is missing here
// either fails in every run or is not needed.
const LOADED_PACKAGES = [
  "@tanstack/react-query",
  "lucide-react",
  "react",
  "react-dom",
  "react-dom/client",
  "react-router",
  "react-router/dom",
  "react/jsx-dev-runtime",
  "react/jsx-runtime",
  "recharts",
  "zod",
];
const STORYBOOK = join(import.meta.dirname, "packages/web/.storybook");

/** Runs every story as a test in a real browser, apart from the other tests, which so never load Storybook. */
export default defineConfig({
  test: {
    projects: [
      {
        extends: true,
        optimizeDeps: { include: LOADED_PACKAGES, noDiscovery: true },
        plugins: [storybookTest({ configDir: STORYBOOK })],
        test: {
          name: "component",
          // Runs every story a second time on the same page, and fails when either run does. A story that leaves
          // something behind, such as a router that stands on another address, so fails here.
          repeats: 1,
          // The head of each file says what it does for every story.
          setupFiles: ["warm-up.ts", "late-packages.ts", "both-widths.ts"].map((file) => join(STORYBOOK, file)),
          browser: {
            enabled: true,
            headless: true,
            provider: playwright(),
            instances: [{ browser: "chromium" }],
          },
        },
      },
    ],
    coverage: configuration.test.coverage,
  },
});
