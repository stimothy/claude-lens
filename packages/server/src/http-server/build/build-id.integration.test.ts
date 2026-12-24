import { mkdirSync, rmSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { buildIdOf } from "./build-id";
import { FileContent } from "./built-files";

const NO_WEB_APP = new Map<string, FileContent>();

test("two builds with the same files have the same ID, wherever they stand", (): void => {
  const first: string | null = buildIdOf(builtServer(), webApp("<html>"));
  const second: string | null = buildIdOf(builtServer(), webApp("<html>"));

  expect(first).toMatch(/^[0-9a-f]{12}$/);
  expect(second).toBe(first);
});

test.each<[string, (folder: string) => void]>([
  ["changed", (folder: string): void => writeFileSync(join(folder, "index.js"), "server = 2;")],
  ["was added", (folder: string): void => writeFileSync(join(folder, "new.js"), "")],
  ["has another name", renameTheOnlyFile],
])("a build has another ID when a file of the server %s", (_name: string, change: (folder: string) => void): void => {
  const folder: string = builtServer();
  const before: string | null = buildIdOf(folder, NO_WEB_APP);

  change(folder);

  expect(buildIdOf(folder, NO_WEB_APP)).not.toBe(before);
});

test("a build has another ID when the web app changed or is missing", (): void => {
  const folder: string = builtServer();

  const ids: (string | null)[] = [webApp("<html>"), webApp("<p>"), NO_WEB_APP].map(
    (files: Map<string, FileContent>): string | null => buildIdOf(folder, files),
  );

  expect(new Set(ids).size).toBe(3);
});

test("the order in which the files are listed does not change the ID", (): void => {
  const folder: string = builtServer();
  const files: [string, FileContent][] = [
    ["/index.html", contentOf("<html>")],
    ["/icon.svg", contentOf("<svg>")],
  ];

  const id: string | null = buildIdOf(folder, new Map<string, FileContent>(files));

  expect(buildIdOf(folder, new Map<string, FileContent>(files.toReversed()))).toBe(id);
});

test("two files have another ID than one that holds the text of both", (): void => {
  const folder: string = builtServer();
  const two = new Map<string, FileContent>([
    ["/a", contentOf("x")],
    ["/b", contentOf("y")],
  ]);
  const one = new Map<string, FileContent>([["/a", contentOf("x/b\ny")]]);

  const id: string | null = buildIdOf(folder, two);

  expect(buildIdOf(folder, one)).not.toBe(id);
});

test("code that runs from its source has no build", (): void => {
  const folder: string = join(temporaryFolder(), "src");

  const id: string | null = buildIdOf(folder, webApp("<html>"));

  expect(id).toBeNull();
});

function builtServer(): string {
  const folder: string = join(temporaryFolder(), "dist");
  mkdirSync(folder);
  writeFileSync(join(folder, "index.js"), "server = 1;");

  return folder;
}

function webApp(page: string): Map<string, FileContent> {
  return new Map<string, FileContent>([["/index.html", contentOf(page)]]);
}

function contentOf(text: string): FileContent {
  return new TextEncoder().encode(text);
}

function renameTheOnlyFile(folder: string): void {
  rmSync(join(folder, "index.js"));
  writeFileSync(join(folder, "other.js"), "server = 1;");
}
