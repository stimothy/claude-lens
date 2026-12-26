// Tests what the web app adds to Vite's build, by building a small page of its own with the app's configuration.

import { mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { runInNewContext } from "node:vm";
import { build } from "vite";
import { expect, test } from "vitest";

const SMALL_IMAGE = '<svg xmlns="http://www.w3.org/2000/svg"/>';

// The build runs here and not in a hook, because a hook has a time limit that a busy machine can exceed.
const built = await buildSmallPage();

test("the head starts with the policy, then the first script, before anything of the app", () => {
  const tags = built.html.match(/<(?:meta|script|link)[^>]*>/g);

  expect(tags).toEqual([
    `<meta http-equiv="Content-Security-Policy" content="default-src &#39;none&#39;; script-src &#39;self&#39;; style-src &#39;self&#39;; img-src &#39;self&#39;; font-src &#39;self&#39;; connect-src &#39;self&#39;; base-uri &#39;none&#39;; form-action &#39;none&#39;">`,
    expect.stringMatching(/^<script src="\/assets\/first-[\w-]+\.js">$/),
    expect.stringMatching(/^<script type="module" crossorigin src="\/assets\/index-[\w-]+\.js">$/),
    expect.stringMatching(/^<link rel="stylesheet" crossorigin href="\/assets\/index-[\w-]+\.css">$/),
  ]);
});

test("the first script shows the stored theme and color set without waiting for the app", () => {
  const shown = shownByFirstScript({ "claude-lens.theme": "dark", "claude-lens.color-vision": "tritan" });

  expect(shown).toEqual({ theme: "dark", colorVision: "tritan" });
});

test.each([{}, { "claude-lens.theme": "sepia", "claude-lens.color-vision": "" }])(
  "the first script takes the stored values %o as no choice",
  (stored) => {
    const shown = shownByFirstScript(stored);

    expect(shown).toEqual({});
  },
);

test("the first script has the page follow a choice that another page keeps, before the app has started", () => {
  const stored = { "claude-lens.theme": "dark" };
  const listeners = {};
  const shown = shownByFirstScript(stored, listeners);

  Object.assign(stored, { "claude-lens.theme": "light", "claude-lens.color-vision": "protan" });
  listeners.storage();

  expect(shown).toEqual({ theme: "light", colorVision: "protan" });
});

test("a small image stays a file, because the policy refuses one that is written into the code", () => {
  expect(asset(/^image-.*\.svg$/)).toBe(SMALL_IMAGE);
  expect(asset(/^index-.*\.js$/)).toMatch(/["'`]\/assets\/image-[\w-]+\.svg["'`]/);
  expect(asset(/^index-.*\.css$/)).toMatch(/url\(\/assets\/image-[\w-]+\.svg\)/);
});

test("the pairs of the theme ship as they are written, and not rewritten for older browsers", () => {
  expect(asset(/^index-.*\.css$/)).toContain("light-dark(#000001,#000002)");
});

function shownByFirstScript(stored, listeners = {}) {
  const document = { documentElement: { dataset: {} } };
  const localStorage = { getItem: (key) => stored[key] ?? null };
  const window = { addEventListener: (name, listener) => void (listeners[name] = listener) };

  runInNewContext(asset(/^first-.*\.js$/), { document, localStorage, window });

  return document.documentElement.dataset;
}

function asset(name) {
  const [, content] = built.assets.find(([file]) => name.test(file));

  return content;
}

async function buildSmallPage() {
  const page = mkdtempSync(join(tmpdir(), "claude-lens-web-build-"));

  try {
    mkdirSync(join(page, "src"));
    writeFileSync(
      join(page, "index.html"),
      '<html><head></head><script type="module" src="/src/app.js"></script></html>',
    );
    writeFileSync(join(page, "src/app.js"), 'import "./app.css"; import image from "./image.svg"; console.log(image);');
    writeFileSync(
      join(page, "src/app.css"),
      "a { color: light-dark(#000001, #000002); background: url(./image.svg); }",
    );
    writeFileSync(join(page, "src/image.svg"), SMALL_IMAGE);
    await build({
      root: page,
      configFile: join(import.meta.dirname, "packages/web/vite.config.mjs"),
      logLevel: "error",
    });

    return {
      html: readFileSync(join(page, "dist/index.html"), "utf8"),
      assets: readdirSync(join(page, "dist/assets")).map((file) => [
        file,
        readFileSync(join(page, "dist/assets", file), "utf8"),
      ]),
    };
  } finally {
    rmSync(page, { recursive: true });
  }
}
