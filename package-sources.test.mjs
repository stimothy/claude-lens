// Holds where an import of another package leads, as docs/design/0004-workspace-and-checks.md describes. The build would
// not show a wrong place: it passes from the source too, and the type check passes from an old build that was left.

import { globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import typescript from "typescript";
import { expect, test } from "vitest";

const SOURCE = join(import.meta.dirname, "packages/contract/src/index.ts");
const BUILD = join(import.meta.dirname, "packages/contract/dist/index.d.ts");
const DEPENDENCIES = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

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

// npm links the folder only when both fit, and otherwise asks the public registry for the package.
test("a package lists another one of the project by its name and exactly its version", () => {
  const packages = globSync("packages/*/package.json", { cwd: import.meta.dirname }).map((file) =>
    JSON.parse(readFileSync(join(import.meta.dirname, file), "utf8")),
  );
  const versions = Object.fromEntries(packages.map(({ name, version }) => [name, version]));

  const listed = packages
    .flatMap((manifest) => DEPENDENCIES.flatMap((kind) => Object.entries(manifest[kind] ?? {})))
    .filter(([name]) => name.startsWith("@claude-lens/"));

  expect(listed).toContainEqual(["@claude-lens/contract", expect.any(String)]);
  expect(listed).toEqual(listed.map(([name]) => [name, versions[name]]));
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

  // The compiler writes every path with slashes, also on Windows, where SOURCE and BUILD hold backslashes.
  return resolvedModule && normalize(resolvedModule.resolvedFileName);
}
