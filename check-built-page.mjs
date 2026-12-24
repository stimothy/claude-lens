// Checks the built page of the web app: that it loads nothing from outside, and that it shows the right theme from the
// start. It runs as part of npm run test:build, and docs/design/0010-web-app.md explains it.

import console from "node:console";
import { existsSync, globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import process from "node:process";

import { CONTENT_SECURITY_POLICY } from "./packages/web/content-security-policy.mjs";

const PAGE = "index.html";
const POLICY_TAG = /<meta http-equiv="Content-Security-Policy" content="([^"]*)">/;
const LOADS_SOMETHING = /<(?:script|link|style|img)\b[^>]*>/i;
// Without type, defer and async, the browser waits for a script before it paints.
const FIRST_SCRIPT = /^<script src="\/assets\/first-[\w-]+\.js">$/;

const build = join(process.cwd(), "packages/web/dist");
if (!existsSync(join(build, PAGE))) {
  throw new Error("There is no built page of the web app. Run npm run build first.");
}

const html = readFileSync(join(build, PAGE), "utf8");
const styles = globSync("**/*.css", { cwd: build }).map((file) => [file, readFileSync(join(build, file), "utf8")]);

checkPolicy();
checkFirstScript();
checkTheme();
checkAddresses(PAGE, addressesInHtml(html));
for (const [file, content] of styles) {
  checkAddresses(file, addressesInStyles(content));
}
console.log("The built page loads only its own files.");

function checkPolicy() {
  // The policy holds only for what stands below it.
  const [beforeFirstLoad] = html.split(LOADS_SOMETHING);
  const [, policy = ""] = POLICY_TAG.exec(beforeFirstLoad) ?? [];

  if (policy.replaceAll("&#39;", "'") !== CONTENT_SECURITY_POLICY) {
    throw new Error(
      `The built page has to start with exactly this content security policy, above everything it loads: ${CONTENT_SECURITY_POLICY}`,
    );
  }
}

function checkFirstScript() {
  const [firstLoad = ""] = LOADS_SOMETHING.exec(html) ?? [];

  if (!FIRST_SCRIPT.test(firstLoad)) {
    throw new Error("The built page has to load the script that shows the stored theme before anything is painted.");
  }
}

function checkTheme() {
  if (!styles.some(([, content]) => content.includes("light-dark("))) {
    throw new Error("The built styles have to keep light-dark(), because the stories test the theme as it is written.");
  }
}

function addressesInHtml(content) {
  const attributes = content.matchAll(/\s(?:src|href)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/gi);

  return [...attributes].map(([, quoted, singleQuoted, bare]) => quoted ?? singleQuoted ?? bare);
}

function addressesInStyles(content) {
  const addresses = content.matchAll(/(?:url\(\s*|@import\s+(?=["']))(?:"([^"]*)"|'([^']*)'|([^\s"')]+))/gi);

  return [...addresses].map(([, quoted, singleQuoted, bare]) => quoted ?? singleQuoted ?? bare);
}

function checkAddresses(file, addresses) {
  for (const address of addresses) {
    // An address that starts with # points into the page itself. Any other one starts at the root, because the same page
    // answers addresses of every depth.
    const isOwnFile = address.startsWith("/") && existsSync(join(build, address.replace(/[?#].*$/, "")));
    if (!isOwnFile && !address.startsWith("#")) {
      throw new Error(`${file} of the built web app names ${address}, which is no file of the build.`);
    }
  }
}
