// Holds the style sheets of the web app to its theme: only theme.css may name a color, and everything else takes its
// colors from there, as docs/design/0010-web-app.md describes.

import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

const THEME = "packages/web/src/theme/theme.css";

// Light first and dark second.
const PAIR = /^light-dark\(#[\da-f]{6}, #[\da-f]{6}\)$/;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|light-dark)\(/i;
const HEX_COLOR = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b/i;
// The names that CSS gives to colors.
const COLOR_NAMES = `
  aliceblue antiquewhite aqua aquamarine azure beige bisque black blanchedalmond blue blueviolet brown burlywood
  cadetblue chartreuse chocolate coral cornflowerblue cornsilk crimson cyan darkblue darkcyan darkgoldenrod darkgray
  darkgreen darkgrey darkkhaki darkmagenta darkolivegreen darkorange darkorchid darkred darksalmon darkseagreen
  darkslateblue darkslategray darkslategrey darkturquoise darkviolet deeppink deepskyblue dimgray dimgrey dodgerblue
  firebrick floralwhite forestgreen fuchsia gainsboro ghostwhite gold goldenrod gray green greenyellow grey honeydew
  hotpink indianred indigo ivory khaki lavender lavenderblush lawngreen lemonchiffon lightblue lightcoral lightcyan
  lightgoldenrodyellow lightgray lightgreen lightgrey lightpink lightsalmon lightseagreen lightskyblue lightslategray
  lightslategrey lightsteelblue lightyellow lime limegreen linen magenta maroon mediumaquamarine mediumblue
  mediumorchid mediumpurple mediumseagreen mediumslateblue mediumspringgreen mediumturquoise mediumvioletred
  midnightblue mintcream mistyrose moccasin navajowhite navy oldlace olive olivedrab orange orangered orchid
  palegoldenrod palegreen paleturquoise palevioletred papayawhip peachpuff peru pink plum powderblue purple
  rebeccapurple red rosybrown royalblue saddlebrown salmon sandybrown seagreen seashell sienna silver skyblue slateblue
  slategray slategrey snow springgreen steelblue tan teal thistle tomato turquoise violet wheat white whitesmoke yellow
  yellowgreen
`
  .trim()
  .split(/\s+/);
const COLOR_NAME = new RegExp(`(?<![\\w-])(?:${COLOR_NAMES.join("|")})(?![\\w-])`, "i");

test("no style sheet beside the theme names a color", () => {
  const styleSheets = globSync("packages/web/{src,.storybook}/**/*.css", { cwd: import.meta.dirname });

  const withColors = styleSheets.filter((file) => valuesWithColors(contentOf(file)).length > 0);

  expect(withColors).toEqual([THEME]);
});

test("every color of the theme is a pair", () => {
  const styles = contentOf(THEME);

  const colors = [...styles.matchAll(/--color-[\w-]+:([^;]+);/g)].map(([, value]) => value);
  const single = [...colors, ...valuesWithColors(styles)].filter((value) => !PAIR.test(value.trim()));

  expect(colors).not.toEqual([]);
  expect(single).toEqual([]);
});

test.each([
  "a { color: #fff; }",
  "a { border: 1px solid #FFFFFF80 }",
  "a { color: rgb(0 0 0); }",
  "a { background: linear-gradient(oklch(0.5 0.1 200), transparent); }",
  "a { box-shadow: 0 0 1px\n Red; }",
  "@media print { a { --mine: white; } }",
])("a color is found in: %s", (styles) => {
  expect(valuesWithColors(styles)).toHaveLength(1);
});

test.each([
  "a { color: var(--color-text); border: 1px solid var(--red); }",
  "a:hover { transition-property: background-color; color: currentColor; }",
  ".red { background: transparent; } #fff { margin: 0; }",
  "/* color: red; */ a { margin: 0; }",
])("no color is found in: %s", (styles) => {
  expect(valuesWithColors(styles)).toEqual([]);
});

function valuesWithColors(styles) {
  const withoutComments = styles.replace(/\/\*.*?\*\//gs, "");
  // A colon in a selector, as in a:hover, is followed by a brace before the next semicolon or closing brace.
  const values = [...withoutComments.matchAll(/:([^:;{}]+)(?=[;}])/g)].map(([, value]) => value);

  return values.filter((value) => [COLOR_FUNCTION, HEX_COLOR, COLOR_NAME].some((color) => color.test(value)));
}

function contentOf(file) {
  return readFileSync(join(import.meta.dirname, file), "utf8");
}
