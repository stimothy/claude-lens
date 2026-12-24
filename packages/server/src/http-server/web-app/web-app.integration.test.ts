import { mkdirSync, rmSync, symlinkSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { builtWebApp, PAGE } from "./built-web-app.test-helper";
import { readWebApp, WebApp } from "./web-app";

test("the files of the build are read under the paths that the page names", (): void => {
  const folder: string = builtWebApp();

  const webApp: WebApp = readWebApp(folder);

  expect([...webApp.files.keys()].sort()).toEqual([
    "/assets/app-1.js",
    "/assets/first-1.js",
    "/assets/theme-1.css",
    "/index.html",
  ]);
  expect(textOf(webApp, "/index.html")).toBe(PAGE);
  expect(textOf(webApp, "/assets/theme-1.css")).toBe("body{margin:0}");
});

test("the policy of the page is kept as a browser reads it", (): void => {
  const folder: string = builtWebApp();

  const webApp: WebApp = readWebApp(folder);

  expect(webApp.policy).toBe("default-src 'none'; script-src 'self'");
});

test("a file outside the build that a link leads to is not read", (): void => {
  const folder: string = builtWebApp();
  const outside: string = temporaryFolder();
  writeFileSync(join(outside, "secret.txt"), "secret");
  symlinkSync(join(outside, "secret.txt"), join(folder, "assets/secret.txt"));
  symlinkSync(outside, join(folder, "assets/outside"));

  const webApp: WebApp = readWebApp(folder);

  expect([...webApp.files.keys()].filter((path: string): boolean => path.endsWith("secret.txt"))).toEqual([]);
});

test.each<[string, (folder: string) => void, string]>([
  ["is missing", (folder: string): void => rmSync(folder, { recursive: true }), "cannot be read"],
  ["has no page", (folder: string): void => rmSync(join(folder, "index.html")), "has no index.html"],
  [
    "lacks a script that the page names",
    (folder: string): void => rmSync(join(folder, "assets/app-1.js")),
    "lacks /assets/app-1.js",
  ],
  [
    "lacks a style that the page names",
    (folder: string): void => rmSync(join(folder, "assets/theme-1.css")),
    "lacks /assets/theme-1.css",
  ],
  ["has a page without a policy", pageWithout(/<meta[^>]*>/), "has no content security policy"],
  ["has a page with an empty policy", pageWithout(/default-src[^"]*/), "has no content security policy"],
  ["has a policy with an escape that is not known", pageWithout(/#39;none/), "has no content security policy"],
  ["is only a page in a folder", emptyFolderAsPage, "has no index.html"],
])("a build that %s counts as none", (_name: string, damage: (folder: string) => void, reason: string): void => {
  const folder: string = builtWebApp();
  damage(folder);

  expect((): WebApp => readWebApp(folder)).toThrow(
    expect.objectContaining({ name: "WebAppMissingError", message: expect.stringContaining(reason) as unknown }),
  );
});

function textOf(webApp: WebApp, path: string): string {
  return new TextDecoder().decode(webApp.files.get(path));
}

function pageWithout(part: RegExp): (folder: string) => void {
  return (folder: string): void => writeFileSync(join(folder, "index.html"), PAGE.replace(part, ""));
}

function emptyFolderAsPage(folder: string): void {
  rmSync(join(folder, "index.html"));
  mkdirSync(join(folder, "index.html"));
}
