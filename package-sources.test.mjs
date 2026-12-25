// Holds where an import of another package leads, as docs/design/0004-workspace-and-checks.md describes. The build would
// not show a wrong place: it passes from the source too, and the type check passes from an old build that was left.

import { globSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import typescript from "typescript";
import { defaultServerConditions } from "vite";
import { expect, test } from "vitest";

import configuration from "./vitest.config.mjs";

const DEPENDENCIES = ["dependencies", "devDependencies", "optionalDependencies", "peerDependencies"];

test.each([
  ["packages/server/tsconfig.json", "contract"],
  ["packages/web/tsconfig.json", "contract"],
  ["packages/web/tsconfig.build.json", "contract"],
  ["packages/cli/tsconfig.json", "contract"],
  ["packages/cli/tsconfig.json", "server"],
])("with %s, an import of the package %s leads to its source", (project, name) => {
  const file = fileOfPackage(name, project);

  expect(file).toBe(join(import.meta.dirname, `packages/${name}/src/index.ts`));
});

test.each([
  ["packages/server/tsconfig.build.json", "contract"],
  ["packages/cli/tsconfig.build.json", "contract"],
  ["packages/cli/tsconfig.build.json", "server"],
])("with %s, an import of the package %s leads to what it has built, and not to its source", (project, name) => {
  const file = fileOfPackage(name, project);

  expect(file).toBe(buildOf(name));
});

// Without this, the tests of a package would run an old build of another one that is left on the disk.
test("the tests that run in Node.js import the source of a package, and find every other module as Vite does", () => {
  const { conditions } = configuration.ssr.resolve;

  expect(conditions).toEqual(expect.arrayContaining(["@claude-lens/source", ...defaultServerConditions]));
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
  expect(listed).toContainEqual(["@claude-lens/server", expect.any(String)]);
  expect(listed).toEqual(listed.map(([name]) => [name, versions[name]]));
});

function buildOf(name) {
  return join(import.meta.dirname, `packages/${name}/dist/index.d.ts`);
}

function fileOfPackage(name, project) {
  const path = join(import.meta.dirname, project);
  const { config } = typescript.readConfigFile(path, typescript.sys.readFile);
  const { options } = typescript.parseJsonConfigFileContent(config, typescript.sys, dirname(path), undefined, path);
  const { resolvedModule } = typescript.resolveModuleName(
    `@claude-lens/${name}`,
    join(dirname(path), "src/made-up.ts"),
    options,
    {
      ...typescript.sys,
      // The build counts as there, so that the test needs none.
      fileExists: (file) => file.endsWith(`/${name}/dist/index.d.ts`) || typescript.sys.fileExists(file),
      directoryExists: (folder) => folder.endsWith(`/${name}/dist`) || typescript.sys.directoryExists(folder),
      realpath: (file) => (file.endsWith(`/${name}/dist/index.d.ts`) ? buildOf(name) : typescript.sys.realpath(file)),
    },
  );

  // The compiler writes every path with slashes, also on Windows, where the expected paths hold backslashes.
  return resolvedModule && normalize(resolvedModule.resolvedFileName);
}
