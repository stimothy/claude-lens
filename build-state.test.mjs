import { mkdirSync, mkdtempSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, onTestFinished, test } from "vitest";

import { buildStateOf, forgetBuild, hashOfSources, saveBuild } from "./packages/cli/bin/build-state.mjs";

const SOURCES = {
  "package-lock.json": "{}",
  "tsconfig.base.json": "{}",
  "packages/server/package.json": "{}",
  "packages/server/src/sessions/session.ts": "export {};",
};

test("a project that was never built, or whose last build was not saved, has no build", () => {
  const project = projectWithBuild();

  forgetBuild(project);

  expect(buildStateOf(project)).toBe("missing");
  expect(buildStateOf(projectWith(SOURCES))).toBe("missing");
});

test("a build fits a source that has not changed, wherever it stands", () => {
  expect(buildStateOf(projectWithBuild())).toBe("fresh");
  expect(hashOfSources(projectWith(SOURCES))).toBe(hashOfSources(projectWith(SOURCES)));
});

test.each([
  ["a file changes", "packages/server/src/sessions/session.ts", "export const a = 1;"],
  ["a file is added", "packages/server/src/sessions/title.ts", ""],
  ["a package is added", "packages/cli/package.json", "{}"],
  ["a file that is no code changes", "packages/server/package.json", '{ "type": "module" }'],
  ["the installed packages change", "package-lock.json", '{ "packages": {} }'],
  ["the options of the compiler change", "tsconfig.base.json", '{ "compilerOptions": {} }'],
])("a build no longer fits when %s", (_, file, content) => {
  const project = projectWithBuild();

  write(project, { [file]: content });

  expect(buildStateOf(project)).toBe("stale");
});

test("a build no longer fits when a file is removed or has another name", () => {
  const project = projectWithBuild();
  const session = join(project, "packages/server/src/sessions/session.ts");

  rmSync(session);
  const withoutFile = buildStateOf(project);
  write(project, { "packages/server/src/sessions/other.ts": "export {};" });

  expect([withoutFile, buildStateOf(project)]).toEqual(["stale", "stale"]);
});

test("two files are told from one that holds the text of both", () => {
  const two = projectWith({ ...SOURCES, "packages/a": "x", "packages/b": "y" });
  const one = projectWith({ ...SOURCES, "packages/a": "xpackages/b\n1\ny" });

  expect(hashOfSources(two)).not.toBe(hashOfSources(one));
});

test("a build still fits when only something changes that is never built", () => {
  const project = projectWithBuild();

  write(project, {
    "README.md": "",
    "packages/server/dist/index.js": "",
    "packages/server/node_modules/hono/index.js": "",
    "packages/server/src/sessions/session.test.ts": "",
    "packages/server/src/sessions/session.integration.test.ts": "",
    "packages/server/src/sessions/session.test-helper.ts": "",
    "packages/web/src/page.stories.tsx": "",
    "packages/web/.storybook/main.ts": "",
    "packages/web/src/.DS_Store": "",
  });
  symlinkSync("nowhere", join(project, "packages/server/src/link.ts"));

  expect(buildStateOf(project)).toBe("fresh");
});

test("what cannot be read is an error, and not a missing or an old build", () => {
  const withoutSource = projectWithBuild();
  const withoutHash = projectWithBuild();

  rmSync(join(withoutSource, "package-lock.json"));
  forgetBuild(withoutHash);
  mkdirSync(join(withoutHash, ".build-hash"));

  expect(() => buildStateOf(withoutSource)).toThrow("ENOENT");
  expect(() => buildStateOf(withoutHash)).toThrow("EISDIR");
});

function projectWithBuild() {
  const project = projectWith(SOURCES);
  saveBuild(project, hashOfSources(project));

  return project;
}

function projectWith(files) {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-build-state-"));
  onTestFinished(() => rmSync(project, { recursive: true }));
  write(project, files);

  return project;
}

function write(project, files) {
  for (const [file, content] of Object.entries(files)) {
    mkdirSync(dirname(join(project, file)), { recursive: true });
    writeFileSync(join(project, file), content);
  }
}
