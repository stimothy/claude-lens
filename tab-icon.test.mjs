// Holds the icon of the tab to the logo of the app and to its theme. The icon is a file of its own with colors of its own,
// because the theme of the page does not reach the tab, as docs/design/0023-frame-of-the-web-app.md describes.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const FRAME = "packages/web/src/frame";
const SHAPE = /\b(?:d|cx|cy|r|viewBox|stroke-?width)="[^"]+"/gi;
// The ground of the bar, a text on it and what is marked there.
const COLORS_OF_THE_BAR = ["bar", "bar-text", "bar-mark"];

test("the icon of the tab has the same shapes as the logo", () => {
  const ofLogo = shapesIn(contentOf(`${FRAME}/logo.tsx`));

  const ofIcon = shapesIn(contentOf(`${FRAME}/tab-icon.svg`));

  expect(ofLogo).toHaveLength(9);
  expect(ofIcon).toEqual(ofLogo);
});

test("the icon of the tab has the colors of the bar in the light theme, and no other", () => {
  const theme = contentOf("packages/web/src/theme/theme.css");
  const colorsOfBar = COLORS_OF_THE_BAR.map(
    (name) => theme.match(`--color-${name}: light-dark\\((#[\\da-f]{6}),`)?.[1],
  );

  const painted = [...contentOf(`${FRAME}/tab-icon.svg`).matchAll(/\b(?:fill|stroke)="([^"]+)"/g)].map(
    ([, color]) => color,
  );

  expect(painted.filter((color) => color !== "none")).toEqual(colorsOfBar);
});

function shapesIn(code) {
  return [...code.matchAll(SHAPE)].map(([shape]) => shape.replace("strokeWidth", "stroke-width"));
}

function contentOf(file) {
  return readFileSync(join(import.meta.dirname, file), "utf8");
}
