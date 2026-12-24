// Checks the page that npm run build has made of the web app. It runs as part of npm run test:build, and built-page.mjs
// says what the page may hold.

import console from "node:console";
import { existsSync, globSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

import { checkBuiltPage } from "./built-page.mjs";

const build = join(process.cwd(), "packages/web/dist");
if (!existsSync(join(build, "index.html"))) {
  throw new Error("There is no built page of the web app. Run npm run build first.");
}

const files = globSync("**/*", { cwd: build })
  .filter((file) => statSync(join(build, file)).isFile())
  .map((file) => `/${file}`);
const styles = files.filter((file) => file.endsWith(".css")).map((file) => [file, contentOf(file)]);

checkBuiltPage({ html: contentOf("/index.html"), styles, files });
console.log("The built page loads only its own files.");

function contentOf(file) {
  return readFileSync(join(build, file), "utf8");
}
