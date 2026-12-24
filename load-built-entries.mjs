// Loads what the build made, because the tests run the source and not the build. It runs as npm run test:build, and
// docs/design/0004-workspace-and-checks.md explains it.

import console from "node:console";
import { globSync } from "node:fs";
import { createRequire } from "node:module";
import { join } from "node:path";
import process from "node:process";

const BUILT_ENTRIES = "packages/*/dist/**/index.js";

const project = process.cwd();
// The built server loads its modules with require, which refuses some modules that import() would accept.
const require = createRequire(join(project, "package.json"));

const entries = globSync(BUILT_ENTRIES, { cwd: project }).sort();
if (entries.length === 0) {
  throw new Error(`There is no built entry file, such as ${BUILT_ENTRIES}. Run npm run build first.`);
}

for (const entry of entries) {
  require(join(project, entry));
  console.log(`Loaded ${entry}`);
}
