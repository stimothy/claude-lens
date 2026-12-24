// Holds where an import of another package leads, as docs/design/0004-workspace-and-checks.md describes. The build would
// not show it: it passes from the source too, and the type check passes from an old build that was left behind.

import { dirname, join } from "node:path";
import typescript from "typescript";
import { expect, test } from "vitest";

const SOURCE = join(import.meta.dirname, "packages/contract/src/index.ts");
const BUILD = join(import.meta.dirname, "packages/contract/dist/index.d.ts");

test.each(["packages/server/tsconfig.json", "packages/web/tsconfig.json", "packages/web/tsconfig.build.json"])(
  "with %s, an import of the contract leads to its source",
  (project) => {
    const file = fileOfContract(project);

    expect(file).toBe(SOURCE);
  },
);

test("the build of the server reads what the contract has built, and not its source", () => {
  const file = fileOfContract("packages/server/tsconfig.build.json");

  expect(file).toBe(BUILD);
});

function fileOfContract(project) {
  const path = join(import.meta.dirname, project);
  const { config } = typescript.readConfigFile(path, typescript.sys.readFile);
  const { options } = typescript.parseJsonConfigFileContent(config, typescript.sys, dirname(path), undefined, path);
  const { resolvedModule } = typescript.resolveModuleName(
    "@claude-lens/contract",
    join(dirname(path), "src/made-up.ts"),
    options,
    {
      ...typescript.sys,
      // The build counts as there, so that the test needs none.
      fileExists: (file) => file.endsWith("/contract/dist/index.d.ts") || typescript.sys.fileExists(file),
      directoryExists: (folder) => folder.endsWith("/contract/dist") || typescript.sys.directoryExists(folder),
      realpath: (file) => (file.endsWith("/contract/dist/index.d.ts") ? BUILD : typescript.sys.realpath(file)),
    },
  );

  return resolvedModule?.resolvedFileName;
}
