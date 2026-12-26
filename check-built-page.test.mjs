import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { expect, test } from "vitest";

import { checkBuiltPage } from "./built-page.mjs";
import { runProgram } from "./run-program.test-helper.mjs";

const PROGRAM = join(import.meta.dirname, "check-built-page.mjs");
const FILES = [
  "/index.html",
  "/assets/first-a_1-.js",
  "/assets/app.js",
  "/assets/theme.css",
  "/assets/a.svg",
  "/assets/a.png",
];

const POLICY_TEXT =
  "default-src 'none'; script-src 'self'; style-src 'self'; img-src 'self'; font-src 'self'; connect-src 'self'; base-uri 'none'; form-action 'none'";
const POLICY = `<meta http-equiv="Content-Security-Policy" content="${POLICY_TEXT.replaceAll("'", "&#39;")}">`;
const FIRST_SCRIPT = '<script src="/assets/first-a_1-.js"></script>';
const VIEWPORT = '<meta name="viewport" content="width=device-width, initial-scale=1" />';
const ICON = '<link rel="icon" type="image/svg+xml" href="/assets/a.svg" />';
const ICON_AS_PNG = '<link rel="icon" type="image/png" sizes="32x32" href="/assets/a.png" />';
const APP = `<meta charset="utf-8" />
    ${VIEWPORT}
    ${ICON_AS_PNG}
    ${ICON}
    <!-- A comment, which loads nothing. -->
    <script type="module" crossorigin src="/assets/app.js?v=1"></script>
    <link rel="stylesheet" crossorigin href="/assets/theme.css">`;
const BODY = '<body>\n    <div id="root"></div>\n  </body>';
const PAGE = pageOf(POLICY + FIRST_SCRIPT + APP, BODY);
const THEME = ":root{--color-page:light-dark(#fff,#000)}";

// The program starts three times, which happens here and not in a test, because a test has a time limit that a busy
// machine can exceed.
const runs = await runsOfProgram();

test("a page that loads only files of the build passes", () => {
  const styles = `${THEME} /* See https://example.com/ and url(https://example.com/). */
    @import "/assets/theme.css"; @import url("/assets/theme.css"); a::before { content: "1.5"; }
    a { grid-template-areas: ".main" "nav.main"; }
    a { background: url( /assets/a.svg#icon ); fill: url(#b); mask: image-set("/assets/a.svg" 1x, url('/assets/a.svg') 2x); }`;

  expect(() => check({ styles })).not.toThrow();
});

test.each([
  ["no policy", pageOf(FIRST_SCRIPT + APP)],
  ["a policy that allows more", PAGE.replace("img-src", "img-src https://example.com")],
  ["a policy that lacks a part", PAGE.replace("; form-action &#39;none&#39;", "")],
  ["the policy in a comment", pageOf(`<!-- ${POLICY} -->${FIRST_SCRIPT}${APP}`)],
  ["the policy in the body", pageOf(FIRST_SCRIPT + APP, `<body>${POLICY}</body>`)],
  ["the policy below a script", pageOf(FIRST_SCRIPT + POLICY + APP)],
  ["the policy below an object", pageOf(`<object data="/assets/a.svg"></object>${POLICY}${FIRST_SCRIPT}${APP}`)],
  ["the policy below a text, which starts the body", pageOf(`Text${POLICY}${FIRST_SCRIPT}${APP}`)],
  ["the policy below a no-break space, which is a text too", PAGE.replace("<head>", "\u00a0<head>")],
  ["something above the page", `<script src="/assets/app.js"></script>${PAGE}`],
  ["no language", PAGE.replace(' lang="en"', "")],
  ["no first script", pageOf(POLICY + APP)],
  ["the first script below the app", pageOf(POLICY + APP + FIRST_SCRIPT)],
  ["a first script that waits for the page", PAGE.replace("<script src", "<script defer src")],
  ["a first script that nothing waits for", PAGE.replace('.js"></script>', '.js" async></script>')],
  ["a module as the first script", PAGE.replace("<script src", '<script type="module" src')],
])("a page with %s is refused", (_name, html) => {
  expect(() => check({ html })).toThrow("has to start with its content security policy and the first script");
});

test("a page whose first script is no file of the build is refused", () => {
  const files = FILES.filter((file) => !file.includes("first"));

  expect(() => check({ files })).toThrow("/assets/first-a_1-.js, which is no file of the build");
});

test("a script may have white space between its tags", () => {
  expect(() => check({ html: PAGE.replace(`v=1"></script>`, `v=1">\n    </script>`) })).not.toThrow();
});

test.each([
  ["its only element for the width inside a script", PAGE.replace(VIEWPORT, "").replace('v=1">', `v=1">${VIEWPORT}`)],
  ["a text inside a script", PAGE.replace('v=1">', 'v=1">start()')],
  ["a script that is not closed", PAGE.replace('v=1"></script>', 'v=1">')],
])("a page with %s is refused", (_name, html) => {
  expect(() => check({ html })).toThrow("a script with content");
});

test("a page that does not tell a phone how wide it is is refused", () => {
  expect(() => check({ html: PAGE.replace(VIEWPORT, "") })).toThrow(`has to hold ${VIEWPORT}`);
});

test.each([
  ["no icon as an SVG", PAGE.replace(ICON, "")],
  ["no icon as a PNG", PAGE.replace(ICON_AS_PNG, "")],
  ["an icon that does not say its type", PAGE.replace(' type="image/svg+xml"', "")],
  ["an icon in a comment alone", PAGE.replace(ICON, `<!-- ${ICON} -->`)],
])("a page with %s is refused", (_name, html) => {
  expect(() => check({ html })).toThrow("has to name the icon of the tab twice");
});

test.each([
  ["another address", ICON.replace("/assets", "https://example.com/assets"), "https://example.com/assets/a.svg"],
  ["a file that is missing", ICON.replace("a.svg", "missing.svg"), "/assets/missing.svg"],
])("a page whose icon comes from %s is refused", (_name, icon, address) => {
  expect(() => check({ html: PAGE.replace(ICON, icon) })).toThrow(`names ${address}, which is no file of the build`);
});

test.each([
  ["code", '<script>console.log("inline")</script>', "a script without a src"],
  ["a module of code", '<script type="module">import "/assets/app.js"</script>', "a script without a src"],
  ["a style", "<style>a { color: red; }</style>", "<style>"],
  ["a style attribute", '<div style="color: red"></div>', '<div style="color: red">'],
  ["an event attribute", '<div onclick="start()"></div>', '<div onclick="start()">'],
  ["an event attribute without quotes", "<div onclick=start()></div>", "<div onclick=start()>"],
  ["another base", '<base href="https://example.com/">', "<base"],
  ["a refresh", '<meta http-equiv="refresh" content="0; url=https://example.com/">', "<meta http-equiv"],
  ["a second policy", POLICY, "<meta http-equiv"],
  ["a width that keeps the user from zooming", VIEWPORT.replace("=1", "=1, user-scalable=no"), "<meta name"],
  ["a second element for the width", VIEWPORT, "<meta name"],
  ["a name that the page does not need", '<meta name="referrer" content="unsafe-url" />', "<meta name"],
  ["an image", '<img src="/assets/a.svg">', "<img"],
  ["a set of images", '<img srcset="https://example.com/a.png 2x">', "<img"],
  ["a video", '<video poster="https://example.com/a.png"></video>', "<video"],
  ["an object", '<object data="https://example.com/a.svg"></object>', "<object"],
  ["a frame", '<iframe srcdoc="<script src=https://example.com/a.js></script>"></iframe>', "<iframe"],
  ["a form", '<form action="https://example.com/"></form>', "<form"],
  ["a title, which would hide the one of each page", "<title>claude-lens</title>", "<title>"],
  ["a slash in place of a space", '<script async/src="https://example.com/a.js"></script>', "<script async/src"],
  ["an unknown attribute of a known element", '<script async src="/assets/app.js"></script>', "<script async"],
  ["a no-break space, which belongs to the name", '<div\u00a0id="root"></div>', "<div\u00a0id"],
  ["an address without quotes", "<script src=https://example.com/a.js></script>", "<script src=https"],
  ["single quotes", "<script src='https://example.com/a.js'></script>", "<script src='https"],
  ["capital letters", '<SCRIPT SRC="https://example.com/a.js"></SCRIPT>', "<SCRIPT"],
  ["a comment that ends early", '<!--> <img src="https://example.com/a.png"> -->', "<!-->"],
  ["a comment that starts in an attribute", '<div id="<!-- " onclick="start()" title=" -->"></div>', '<div id="<!-- "'],
  ["a comment that ends in another way", '<!-- --!> <img src="https://example.com/a.png"> -->', "<!-- --!>"],
])("a page with %s is refused", (_name, part, named) => {
  expect(() => check({ html: PAGE.replace("</body>", `${part}</body>`) })).toThrow(named);
  expect(() => check({ html: PAGE.replace("</head>", `${part}</head>`) })).toThrow(named);
});

test.each([
  ['<script src="https://example.com/a.js"></script>', "https://example.com/a.js"],
  ['<script src="//example.com/a.js"></script>', "//example.com/a.js"],
  ['<script src="//assets/app.js"></script>', "//assets/app.js"],
  ['<script src="/\\assets/app.js"></script>', "/\\assets/app.js"],
  ['<script src="assets/app.js"></script>', "assets/app.js"],
  ['<script src=""></script>', "names , which"],
  ['<script src="#top"></script>', "#top"],
  ['<script src="data:text/javascript,start()"></script>', "data:text/javascript"],
  ['<link rel="preconnect" href="https://example.com">', "https://example.com"],
  ['<link rel="stylesheet" href="/assets/missing.css">', "/assets/missing.css"],
])("a page with %s is refused", (part, address) => {
  expect(() => check({ html: PAGE.replace("</head>", `${part}</head>`) })).toThrow(address);
});

test.each([
  ["a { background: url(https://example.com/a.png); }", "https://example.com/a.png"],
  ["a { background: url(//assets/theme.css); }", "//assets/theme.css"],
  ["a { background: URL( https://example.com/a.png ); }", "https://example.com/a.png"],
  ["a { background: url(/assets/missing.png); }", "/assets/missing.png"],
  ["a { background: url(data:image/png;base64,AAAA); }", "data:image/png"],
  ["a { background: url('data:image/png;base64,AAAA'); }", "data:image/png"],
  ['a { src: url( "//example.com/a.woff2" ); }', "//example.com/a.woff2"],
  ['a { background: image-set("https://example.com/a.png" 1x); }', "https://example.com/a.png"],
  ['a { background: image-set("/missing.png" 1x); }', "/missing.png"],
  ['@import "https://example.com/a.css";', "https://example.com/a.css"],
  ['@import"https://example.com/a.css";', "https://example.com/a.css"],
  ['@import "\\68ttps\\3a\\2f\\2f example.com";', "\\68ttps"],
  ['a::before { content: "\\"https://example.com"; }', "https://example.com"],
  ['a { content: "a\\\r\nb" "https://example.com/a.png"; }', "names a\\"],
  ['a { content: "/*"; background: url(https://example.com/a.png); content: "*/"; }', "/*"],
])("styles with %j are refused", (part, address) => {
  expect(() => check({ styles: `${THEME}\n${part}` })).toThrow(address);
});

test.each([
  ["\\", "a { background: u\\72l(https://example.com/a.png); }"],
  ["\\", "a { background: U\\52L(https://example.com/a.png); }"],
  ["\\", "a { background: \\75rl(https://example.com/a.png); }"],
  ["\\", "a { background: \\75 rl(https://example.com/a.png); }"],
  ["\\", "a { background: \\url(https://example.com/a.png); }"],
  ["\\", "@import \\75rl(https://example.com/a.css);"],
  ["\\", '@\\69mport "https://example.com/a.css";'],
  ["\\", 'a { background: im\\61ge-set("https://example.com/a.png" 1x); }'],
  ["\\", "a { --mine: u\\72l(https://example.com/a.png); background: var(--mine); }"],
  ["\\", '.a\\"{} b { background: image-set("https://example.com/a.png" 1x); }'],
  ["\\", ".a\\:b { margin: 0; }"],
  ["url(", 'a { mask: url(#\\"), image-set("https://example.com/a.png" 1x); }'],
  ["url(", 'a { mask: url(#a"), image-set("https://example.com/a.png" 1x); }'],
  ["url(", "a { mask: url(#a'), image-set('https://example.com/a.png' 1x); }"],
  ["url(", '@import url(#a");@import "https://example.com/a.css";'],
  ["url(", 'a { mask: url(\u00a0"#a"); }'],
  ["url(", "a { mask: url(#a b); }"],
  ["url(", "a { mask: url(#a\\62); }"],
  ["url(", "a { mask: url(#a"],
  ['"', 'a { content: "\f image-set(" https://example.com/a.png" 1x); content: "\f; }'],
  ['"', 'a { content: "; } b { margin: 0; }'],
  ["'", "a { content: '; } b { margin: 0; }"],
])("styles with a %s that the check cannot read are refused: %j", (unreadable, part) => {
  expect(() => check({ styles: `${THEME}\n${part}` })).toThrow(`holds a ${unreadable} that the check cannot read`);
});

test("styles with a backslash in a comment pass", () => {
  expect(() => check({ styles: `${THEME} /* u\\72l( */` })).not.toThrow();
});

test("styles whose pairs of colors were rewritten for older browsers are refused", () => {
  const styles = ":root{--color-page:var(--lightningcss-light,#fff)var(--lightningcss-dark,#000)}";

  expect(() => check({ styles })).toThrow("light-dark()");
});

test.each([
  ["a { padding: var(--distance-medum); }", "--distance-medum"],
  ["a { margin: calc(2 * VAR( --distnce-small )); }", "--distnce-small"],
  ["a { color: var(--color-txt, var(--color-page)); }", "--color-txt"],
  ["a { color: var(--color-page, var(--color-txt)); }", "--color-txt"],
  ["a { color: var(--Color-Page); }", "--Color-Page"],
  ["a { --empty: ; padding: var(--empty); }", "--empty"],
  ["a { --empty: /* 1px */; padding: var(--empty); }", "--empty"],
  ["/* a { --mine: 1px; } */ a { padding: var(--mine); }", "--mine"],
])("styles that use a name without a value are refused: %s", (part, name) => {
  expect(() => check({ styles: `${THEME}\n${part}` })).toThrow(`use ${name}, to which no style sheet gives a value`);
});

test("styles may use a name that any of them gives a value, or that a component sets", () => {
  const styles = [
    [
      "/assets/app.css",
      "a{--mine:1px;margin:var(--space-above) var(--time-axis);padding:var(--mine) var(--size);top:var(--room-for-header)}",
    ],
    [
      "/assets/theme.css",
      `${THEME}:root{--color-text:var(--color-page);--size:1px}/* var(--none) */a{content:"var(--none)"}`,
    ],
  ];

  expect(() => checkBuiltPage({ html: PAGE, styles, files: FILES })).not.toThrow();
});

test.each(['"x"', "'x'", '""', '/* c */ "x"', "url(#a)"])("a name whose whole value is %s has a value", (value) => {
  expect(() => check({ styles: `${THEME} a{--mine:${value};content:var(--mine)}` })).not.toThrow();
});

test("the program reads the page, its styles and the names of the files from the build", () => {
  expect(runs.withoutBuild).toEqual({ failed: true, output: expect.stringContaining("Run npm run build first") });
  expect(runs.withOwnFiles).toEqual({ failed: false, output: "The built page loads only its own files.\n" });
  expect(runs.withForeignFont).toEqual({
    failed: true,
    output: expect.stringContaining("/assets/other.css of the built web app names https://example.com/a.woff2"),
  });
});

function pageOf(head, body = BODY) {
  return `<!doctype html>\n<html lang="en">\n  <head>\n    ${head}\n  </head>\n  ${body}\n</html>\n`;
}

function check({ html = PAGE, styles = THEME, files = FILES }) {
  checkBuiltPage({ html, styles: [["/assets/theme.css", styles]], files });
}

function write(project, file, content) {
  const path = join(project, "packages/web/dist", file);
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, content);
}

async function runsOfProgram() {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-built-page-"));

  try {
    const withoutBuild = await runProgram([PROGRAM], { folder: project });
    FILES.forEach((file) => write(project, file, ""));
    write(project, "/index.html", PAGE);
    write(project, "/assets/theme.css", THEME);
    const withOwnFiles = await runProgram([PROGRAM], { folder: project });
    write(project, "/assets/other.css", 'a { src: url("https://example.com/a.woff2"); }');
    const withForeignFont = await runProgram([PROGRAM], { folder: project });

    return { withoutBuild, withOwnFiles, withForeignFont };
  } finally {
    rmSync(project, { recursive: true });
  }
}
