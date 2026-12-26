import { expect, test } from "vitest";

import { linearColorOf } from "./linear-color.test-helper";
import { ColorSet, colorSetsOf } from "./theme-sets.test-helper";

const PAIR = "light-dark(#111111, #eeeeee)";

test("a set for color blindness holds its own colors and the default ones that it does not replace", (): void => {
  const styles = `
    /* :root { --color-page: none; } */
    :root { color-scheme: light dark; --color-page: ${PAIR}; --color-text: light-dark(#222222, #dddddd) }
    :root[data-color-vision="tritan"] { --color-text: light-dark(#333333, #cccccc); }
    a::before { content: "{"; color: var(--color-text); }
  `;

  const sets: ColorSet[] = colorSetsOf(styles);

  expect(sets).toEqual([
    aSet("light", "default", "#111111", "#222222"),
    aSet("dark", "default", "#eeeeee", "#dddddd"),
    aSet("light", "protan", "#111111", "#222222"),
    aSet("dark", "protan", "#eeeeee", "#dddddd"),
    aSet("light", "deutan", "#111111", "#222222"),
    aSet("dark", "deutan", "#eeeeee", "#dddddd"),
    aSet("light", "tritan", "#111111", "#333333"),
    aSet("dark", "tritan", "#eeeeee", "#cccccc"),
  ]);
});

test.each([
  `@media (prefers-contrast: more) { :root { --color-page: ${PAIR}; } }`,
  `:root { @media print { --color-page: ${PAIR}; } }`,
  `@supports (color: red) { a { content: "}"; } :root { --color-page: ${PAIR} } }`,
  `:root[data-theme="dark"] { --color-page: ${PAIR}; }`,
  `:root[data-color-vision="protan"] a { --color-page: ${PAIR}; }`,
  `body { background: ${PAIR}; }`,
  `:root { --page: ${PAIR}; }`,
  ":root { --color-page: #111111; }",
  ":root { --color-page: var(--color-text); }",
  `:root { --color-page: ${PAIR} !important; }`,
  // Neither the name nor the function shows here that this is a color.
  ":root { --c\\6flor-page: light\\-dark(#111111, #eeeeee); }",
])("a color that no set shows for sure is refused: %s", (styles: string): void => {
  expect((): ColorSet[] => colorSetsOf(styles)).toThrow(TypeError);
});

function aSet(theme: ColorSet["theme"], colorVision: ColorSet["colorVision"], page: string, text: string): ColorSet {
  const colors = new Map([
    ["page", linearColorOf(page)],
    ["text", linearColorOf(text)],
  ]);

  return { theme, colorVision, colors };
}
