import { execFile } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { promisify } from "node:util";
import { afterEach, beforeEach, expect, test } from "vitest";

import { CONTENT_SECURITY_POLICY } from "./packages/web/content-security-policy.mjs";

const PROGRAM = join(import.meta.dirname, "check-built-page.mjs");
const POLICY = `<meta http-equiv="Content-Security-Policy" content="${CONTENT_SECURITY_POLICY.replaceAll("'", "&#39;")}">`;
const FIRST_SCRIPT = '<script src="/assets/first-abc_12-.js"></script>';
const APP = '<script type="module" src="/assets/app.js?v=1"></script><link rel="stylesheet" href="/assets/theme.css">';
const THEME = ":root{--color-page:light-dark(#fff,#000)}";

let project;

beforeEach(() => {
  project = mkdtempSync(join(tmpdir(), "claude-lens-built-page-"));
  write("index.html", POLICY + FIRST_SCRIPT + APP);
  write("assets/first-abc_12-.js", "");
  write("assets/app.js", 'const namespace = "http://www.w3.org/2000/svg";');
  write("assets/theme.css", THEME);
});

afterEach(() => {
  rmSync(project, { recursive: true });
});

test("a page that loads only files of the build passes", async () => {
  write("index.html", `${POLICY}${FIRST_SCRIPT}${APP}<a href="#top">Up</a>`);
  write(
    "assets/page.css",
    `@import "/assets/theme.css"; @import url("/assets/theme.css");
    a { background: url(/assets/a.svg#icon); fill: url("#b"); }`,
  );
  write("assets/a.svg", "");

  await expect(checkBuiltPage()).resolves.toContain("loads only its own files");
});

test("a missing page is refused", async () => {
  rmSync(join(project, "packages/web/dist/index.html"));

  await expect(checkBuiltPage()).rejects.toThrow("Run npm run build first");
});

test.each([
  ["no policy", FIRST_SCRIPT + APP],
  ["a policy that allows one more address", POLICY.replace("img-src", "img-src https://example.com") + FIRST_SCRIPT],
  ["a policy that lacks a part", POLICY.replace("; form-action &#39;none&#39;", "") + FIRST_SCRIPT],
  ["the policy below a script", FIRST_SCRIPT + POLICY],
  ["the policy below a style sheet", `<link rel="stylesheet" href="/assets/theme.css">${POLICY}${FIRST_SCRIPT}`],
])("a page with %s is refused", async (_name, html) => {
  write("index.html", html);

  await expect(checkBuiltPage()).rejects.toThrow("content security policy");
});

test.each([
  ["no first script", APP],
  ["the first script below the app", APP + FIRST_SCRIPT],
  ["a first script that waits for the page", FIRST_SCRIPT.replace("src", "defer src") + APP],
  ["a first script that nothing waits for", FIRST_SCRIPT.replace("></", " async></") + APP],
  ["a module as the first script", FIRST_SCRIPT.replace("src", 'type="module" src') + APP],
])("a page with %s is refused", async (_name, html) => {
  write("index.html", POLICY + html);

  await expect(checkBuiltPage()).rejects.toThrow("before anything is painted");
});

test("styles whose pairs of colors were rewritten for older browsers are refused", async () => {
  write("assets/theme.css", ":root{--color-page:var(--lightningcss-light,#fff)var(--lightningcss-dark,#000)}");

  await expect(checkBuiltPage()).rejects.toThrow("light-dark()");
});

test.each([
  ["index.html", '<script src="https://example.com/app.js"></script>', "https://example.com/app.js"],
  ["index.html", '<script src="//example.com/app.js"></script>', "//example.com/app.js"],
  ["index.html", "<link href='/assets/missing.css'>", "/assets/missing.css"],
  ["index.html", '<script src="assets/app.js"></script>', "assets/app.js"],
  ["index.html", "<IMG SRC=/missing.png>", "/missing.png"],
  ["index.html", '<img src="data:image/png;base64,AAAA">', "data:image/png"],
  ["assets/page.css", "a { background: url(https://example.com/a.png); }", "https://example.com/a.png"],
  ["assets/page.css", 'a { src: url( "//example.com/a.woff2" ); }', "//example.com/a.woff2"],
  ["assets/page.css", "a { background: URL('data:image/png;base64,AAAA'); }", "data:image/png"],
  ["assets/page.css", '@import "https://example.com/a.css";', "https://example.com/a.css"],
])("%s with %s is refused", async (file, content, address) => {
  write(file, file === "index.html" ? POLICY + FIRST_SCRIPT + content : content);

  await expect(checkBuiltPage()).rejects.toThrow(address);
});

function write(file, content) {
  const path = join(project, "packages/web/dist", file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

async function checkBuiltPage() {
  const { stdout } = await promisify(execFile)(process.execPath, [PROGRAM], { cwd: project });

  return stdout;
}
