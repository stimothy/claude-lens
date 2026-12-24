import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";

/** A made-up page as the build of the web app writes it, with its policy escaped. */
export const PAGE = `<!doctype html>
<html lang="en">
  <head>
    <meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;self&#39;">
    <script src="/assets/first-1.js"></script>
    <script type="module" crossorigin src="/assets/app-1.js?v=1"></script>
    <link rel="stylesheet" crossorigin href="/assets/theme-1.css">
  </head>
  <body><div id="root"></div></body>
</html>`;

/** Writes a made-up build of the web app into a folder that is removed when the running test ends. */
export function builtWebApp(): string {
  const folder: string = join(temporaryFolder(), "dist");
  mkdirSync(join(folder, "assets"), { recursive: true });
  writeFileSync(join(folder, "index.html"), PAGE);
  writeFileSync(join(folder, "assets/first-1.js"), "first();");
  writeFileSync(join(folder, "assets/app-1.js"), "app();");
  writeFileSync(join(folder, "assets/theme-1.css"), "body{margin:0}");

  return folder;
}
