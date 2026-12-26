// Holds the style sheets of the web app to its named sizes: only sizes.css may write a font size, a corner or a distance as
// a figure, and everything else takes these from there, as docs/design/0010-web-app.md describes.

import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const SIZES = "packages/web/src/theme/sizes.css";

// The properties whose values have names, each with its longhands. The shorthand "font" sets a font size as well.
const NAMED_PROPERTY =
  /^(?:font|font-size|border-(?:[a-z]+-){0,2}radius|(?:margin|padding)(?:-(?:top|right|bottom|left|(?:block|inline)(?:-start|-end)?))?|(?:grid-)?(?:row-|column-)?gap)$/i;
const NAME = String.raw`var\(\s*--[\w-]+\s*\)`;
const PERCENTAGE = String.raw`[+-]?(?:\d+\.?\d*|\.\d+)%`;
// Inside calc() a number without a unit can only multiply or divide a size, so it is no size of its own.
const CALCULATION = String.raw`calc\((?:${NAME}|${PERCENTAGE}|(?:\d+\.?\d*|\.\d+)(?![\w.%])|[\s()*/+-])+\)`;
const PART = `(?:${NAME}|${CALCULATION}|${PERCENTAGE}|0|auto|inherit)`;
// A slash stands between the two radii of a corner.
const FREE_OF_FIGURES = new RegExp(String.raw`^${PART}(?:\s*/\s*${PART}|\s+${PART})*$`, "i");

test("no style sheet beside the one of the sizes writes a font size, a corner or a distance as a figure", () => {
  const styleSheets = globSync("packages/web/{src,.storybook}/**/*.css", { cwd: import.meta.dirname });

  const figures = styleSheets
    .filter((file) => file !== SIZES)
    .flatMap((file) => figuresOf(contentOf(file)).map((figure) => `${file}: ${figure}`));

  expect(styleSheets).toContain(SIZES);
  expect(figures).toEqual([]);
});

test.each([
  "a { font-size: 0.8125rem; }",
  "a { font-size: small }",
  "a { font: bold 14px serif; }",
  "a { border-radius: 4px; }",
  "a { border-start-end-radius: 4px; }",
  "a { border-top-left-radius: var(--corner) 4px; }",
  "a { margin: 0 auto 1rem; }",
  "a { margin-top: -1px; }",
  "a { MARGIN-INLINE-START: 1REM; }",
  "a { padding: .5em; }",
  "a { padding-block: 0\n 1lh; }",
  "a { gap: 0.5rem var(--distance-large); }",
  "a { row-gap: normal; }",
  "a { grid-column-gap: 2ch; }",
  "@media print { a { b { padding: 1cm } } }",
  "a { margin: calc(var(--distance-large) - 1px); }",
  "a { margin: calc(1rem * 2); }",
  "a { margin: var(--distance-large, 1rem); }",
  "a { padding: max(1rem, 5%); }",
  "a { margin: 1px !important; }",
])("a figure is found in: %s", (styles) => {
  expect(figuresOf(styles)).toHaveLength(1);
});

test.each([
  "a { font-size: var(--font-size-small); font: inherit; border-radius: 50% / 10%; }",
  "a { margin: 0 auto; padding: 0 var( --distance-small ) 5%; gap: inherit; }",
  "a { margin: calc(-1 * var(--distance-small)) calc((var(--distance-small) + 2.5%) / 2); }",
  "a { margin: 0 !important; }",
  "a { width: 30rem; border: 1px solid; line-height: 1rem; outline-offset: 2px; scroll-margin: 1px; }",
  "a { font-family: serif; font-weight: bold; margin-trim: none; }",
  "@container (width < 30rem) { a:hover { margin: 0; } }",
  "a { --margin: 1rem; }",
  "/* margin: 1rem; */ a { margin: 0; }",
])("no figure is found in: %s", (styles) => {
  expect(figuresOf(styles)).toEqual([]);
});

function figuresOf(styles) {
  const withoutComments = styles.replace(/\/\*.*?\*\//gs, "");
  // A colon in a selector, as in a:hover, is followed by a brace before the next semicolon or closing brace.
  const declarations = [...withoutComments.matchAll(/([\w-]+)\s*:([^:;{}]+)(?=[;}])/g)];

  return declarations
    .map(([, property, value]) => ({ property, value: value.replace(/!\s*important\s*$/i, "").trim() }))
    .filter(({ property, value }) => NAMED_PROPERTY.test(property) && !FREE_OF_FIGURES.test(value))
    .map(({ property, value }) => `${property}: ${value}`);
}

function contentOf(file) {
  return readFileSync(join(import.meta.dirname, file), "utf8");
}
