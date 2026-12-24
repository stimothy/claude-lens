import { globSync } from "node:fs";
import { dirname } from "node:path";
import { mergeConfig } from "vitest/config";

import configuration from "./vitest.config.mjs";

const MINIMUM_LINE_COVERAGE = 80;

// Every package is found by its package.json, so a new package is held to the mark without a change here.
const packageFolders = globSync("packages/*/package.json", { cwd: import.meta.dirname })
  .map(dirname)
  .sort();

/** Holds each package to the mark, for adding up the reports of all kinds of tests. */
export default mergeConfig(configuration, {
  test: {
    coverage: {
      enabled: true,
      thresholds: Object.fromEntries(
        packageFolders.map((folder) => [`${folder}/src/**`, { lines: MINIMUM_LINE_COVERAGE }]),
      ),
    },
  },
});
