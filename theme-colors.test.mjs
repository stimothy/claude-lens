// Holds the style sheets and the code of the web app to its theme: only theme.css may name a color, and everything else
// takes its colors from there, as docs/design/0010-web-app.md describes.

import { globSync, readFileSync } from "node:fs";
import { join } from "node:path";
import typescript from "typescript";
import { expect, test } from "vitest";

const THEME = "packages/web/src/theme/theme.css";

// Light first and dark second.
const PAIR = /^light-dark\(#[\da-f]{6}, #[\da-f]{6}\)$/;
const COLOR_FUNCTION = /\b(?:rgba?|hsla?|hwb|lab|lch|oklab|oklch|color|color-mix|device-cmyk|light-dark)\(/i;
const HEX_COLOR = /#(?:[\da-f]{8}|[\da-f]{6}|[\da-f]{3,4})\b/i;
// The names that CSS gives to colors. currentColor is none: it takes the color that the theme gave the element.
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
  yellowgreen transparent
`;
// The names for the colors of the browser and the system, first the present ones and then the deprecated ones.
const SYSTEM_COLOR_NAMES = `
  accentcolor accentcolortext activetext buttonborder buttonface buttontext canvas canvastext field fieldtext graytext
  highlight highlighttext linktext mark marktext selecteditem selecteditemtext visitedtext
  activeborder activecaption appworkspace background buttonhighlight buttonshadow captiontext inactiveborder
  inactivecaption inactivecaptiontext infobackground infotext menu menutext scrollbar threeddarkshadow threedface
  threedhighlight threedlightshadow threedshadow window windowframe windowtext
`;
// The names of the system that are ordinary words. In code, such a word is a color only where a color is asked for.
const ORDINARY_WORDS = ["background", "canvas", "field", "highlight", "mark", "menu", "scrollbar", "window"];
const COLOR_NAME = oneOf(wordsOf(COLOR_NAMES));
const SYSTEM_COLOR_NAME = oneOf(wordsOf(SYSTEM_COLOR_NAMES));
const NAME_OF_NOTHING_ELSE = oneOf(
  wordsOf(COLOR_NAMES + SYSTEM_COLOR_NAMES).filter((name) => !ORDINARY_WORDS.includes(name)),
);
// Some of the system's names are ordinary words, as in "transition: background 0.2s". These properties take such a word
// and never a color, and neither a file name nor a quoted text is one.
const TAKES_NO_COLOR =
  /^(?:-webkit-)?(?:animation|composes|container|counter|font|grid|transition|view-transition|will-change)/i;
const ADDRESS_OR_STRING = /url\([^)]*\)|"[^"]*"|'[^']*'/gi;
// A colon in a selector, as in a:hover, is followed by a brace before the next semicolon or closing brace.
const DECLARATION = /([\w-]*)\s*:([^:;{}]+)(?=[;}]|$)/g;
const ESCAPE = /\\(?:([\da-f]{1,6})\s?|(.))/gis;

// What asks for a color in code: an attribute, a property, a variable or a function with one of these words in its name.
// One that speaks of color vision asks for none.
const ASKS_FOR_A_COLOR =
  /(?<![a-z])(?:background|border|colou?rs?(?!-vision)|decoration|emphasis|fill|outline|shadow|stroke)(?![a-z])/;
// What stands beside a color in the value of a property, such as in "1px solid" and "linear-gradient(to right,". A text
// that holds any other word is meant for a reader, who may well read of a red dot.
const REST_OF_A_VALUE =
  /[\w-]+\(|[),/]|[+-]?[\d.]+[a-z%]*|\b(?:solid|dashed|dotted|double|groove|ridge|outset|inset|thin|medium|thick|to|top|right|bottom|left|center|none)\b/gi;

// Shows that the test below reads the code of every kind.
const ONE_FILE_OF_EACH_KIND = [
  "packages/web/src/theme/theme-choice.ts",
  "packages/web/src/theme/theme-switch.tsx",
  "packages/web/src/theme/theme-switch.stories.tsx",
  "packages/web/.storybook/preview.ts",
];

// Parsing is slow on a busy computer, so it happens here, where no limit of time holds.
const CODE = globSync("packages/web/{src,.storybook}/**/*.{ts,tsx}", { cwd: import.meta.dirname })
  // These hold made-up colors, and nothing of them is shown.
  .filter((file) => !/\.(?:test|test-helper)\.tsx?$/.test(file))
  .map((file) => ({ file, colors: textsWithColors(contentOf(file)) }));

test("no style sheet beside the theme names a color", () => {
  const styleSheets = globSync("packages/web/{src,.storybook}/**/*.css", { cwd: import.meta.dirname });

  const withColors = styleSheets.filter((file) => valuesWithColors(contentOf(file)).length > 0);

  expect(withColors).toEqual([THEME]);
});

test("no code names a color", () => {
  const withColors = CODE.filter(({ colors }) => colors.length > 0);

  expect(CODE.map(({ file }) => file)).toEqual(expect.arrayContaining(ONE_FILE_OF_EACH_KIND));
  expect(withColors).toEqual([]);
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
  "a { color: device-cmyk(0 1 1 0); }",
  "a { border: 1px solid TRANSPARENT; }",
  "a { color: CanvasText; }",
  "a { outline: 2px solid highlight }",
  "a { background: var(--mine, BUTTONFACE); }",
  "a { color: WindowText; }",
  "a { background: Background; }",
  "a { --mine: Menu; }",
  "a { color: C\\61nvas; }",
  "a { color: \\000072 ed; }",
  "a { color: \\r\\67 b(0 0 0); }",
  "a { \\63olor: r\\65\nd }",
])("a color is found in: %s", (styles) => {
  expect(valuesWithColors(styles)).toHaveLength(1);
});

test.each([
  "a { color: var(--color-text); border: 1px solid var(--red); }",
  "a:hover { transition-property: background-color; color: currentColor; }",
  "a { border: 1px solid CURRENTCOLOR; }",
  ".red { background: none; } #fff { margin: 0; }",
  "a { transition: background 0.2s; will-change: background; animation: highlight 1s; }",
  "a { font: menu; grid-area: field; container-name: window; view-transition-name: canvas; }",
  "a { background: url(./background.svg); content: 'Mark'; }",
  ".a { composes: menu; } .b { composes: field from './form.module.css'; }",
  "a { background-size: cover; appearance: textfield; color: var(--menu); }",
  "/* color: red; */ a { margin: 0; }",
  ".hover\\:red { margin: 0; } a { content: '\\201C'; quotes: '\\'' 'Mark'; }",
])("no color is found in: %s", (styles) => {
  expect(valuesWithColors(styles)).toEqual([]);
});

test.each([
  '<Line stroke="red" />',
  "<Line stroke={isLeast ? 'Canvas' : undefined} />",
  '<Line stroke={"#fff"} />',
  "<Line stroke={`rgb(${red} 0 0)`} />",
  '<Line stroke="\\72 ed" />',
  '<p style={{ border: "1px solid Red" }} />',
  "<p style={{ border: `${width}px solid red` }} />",
  '<p style={{ "background-color": "Menu" }} />',
  'const AXIS_COLOR = "Window";',
  'const axis = "1px dashed gray";',
  "const axis = `${width}px solid red`;",
  'const PALETTE = ["#ff0000"];',
  'const PALETTE = ["rgb(255 0 0)"];',
  '<p style={{ textDecoration: "underline red" }} />',
  '<p style={{ textEmphasis: "filled red" }} />',
  'const COLOR_VISION_SAMPLE = "red";',
  'const COLOR_VISION_STROKE = "Canvas";',
  'const COLOR_HINT = "For people who cannot tell red from green.";',
  'const lines = pick(["linear-gradient(to right, red 10%, blue)"]);',
  'function strokeOf() { return "canvas"; }',
  'element.style.backgroundColor = "field";',
  'element.style.setProperty("color", "CanvasText");',
  'element.style.cssText = "margin: 0; color: highlight";',
  "const styles = `a { color: teal; }`;",
  'const color = "\\u0072ed";',
])("a color is found in the code: %s", (code) => {
  expect(textsWithColors(code)).toHaveLength(1);
});

test.each([
  '<Line stroke="var(--color-series-1)" fill="none" />',
  "const color = `var(--color-series-${series})`;",
  '<p style={{ color: "currentColor" }}>A red dot</p>',
  'const names = { protan: "Protan (weak red)" };',
  'const note = "Shown in: red, for an error";',
  'const COLOR_VISION_HINT = "For people who cannot tell red from green.";',
  '<Choice colorVision="Weak red" />',
  'const place = "window"; const role = <ul role="menu" />;',
  '<a href="#content" className="field">#12</a>;',
  "// red\nconst red = blue.green;",
])("no color is found in the code: %s", (code) => {
  expect(textsWithColors(code)).toEqual([]);
});

function valuesWithColors(styles) {
  const withoutComments = styles.replace(/\/\*.*?\*\//gs, "");

  return [...withoutEscapes(withoutComments).matchAll(DECLARATION)]
    .filter(([, property, value]) => holdsColor(property, value))
    .map(([, , value]) => value);
}

function textsWithColors(code) {
  const texts = [];
  const collect = (node, askedBy) => {
    const name = nameOf(node) ?? askedBy;
    const text = textOf(node);
    if (text !== undefined && isColorIn(withoutEscapes(text), name)) {
      texts.push(text);
    }
    typescript.forEachChild(node, (child) => collect(child, name));
  };
  collect(typescript.createSourceFile("code.tsx", code, typescript.ScriptTarget.Latest, true), "");

  return texts;
}

// The name of what a text is given to, in the way of a property of CSS: strokeColor and STROKE_COLOR become stroke-color.
function nameOf(node) {
  const isAssignment =
    typescript.isBinaryExpression(node) && node.operatorToken.kind === typescript.SyntaxKind.EqualsToken;
  const named = isAssignment ? node.left : node.name;

  return named
    ?.getText()
    .replace(/([a-z])([A-Z])/g, "$1-$2")
    .replaceAll("_", "-")
    .toLowerCase();
}

// What a template fills in later counts as a number, so that the text around it is read as one.
function textOf(node) {
  if (typescript.isTemplateExpression(node)) {
    return [node.head.text, ...node.templateSpans.map(({ literal }) => literal.text)].join("0");
  }

  return typescript.isStringLiteralLike(node) ? node.text : undefined;
}

function isColorIn(text, askedBy) {
  const declarations = [...text.matchAll(DECLARATION)].filter(([, property]) => ASKS_FOR_A_COLOR.test(property));

  return (
    [COLOR_FUNCTION, HEX_COLOR].some((color) => color.test(text)) ||
    (ASKS_FOR_A_COLOR.test(askedBy) && holdsColor(askedBy, text)) ||
    declarations.some(([, property, value]) => holdsColor(property, value)) ||
    (NAME_OF_NOTHING_ELSE.test(text) && isWholeValue(text))
  );
}

function isWholeValue(text) {
  return text.replace(new RegExp(NAME_OF_NOTHING_ELSE, "gi"), "").replace(REST_OF_A_VALUE, "").trim() === "";
}

// An escaped character is part of a name or a text and never ends one, whatever it is.
function withoutEscapes(styles) {
  return styles.replace(ESCAPE, (_escape, code, character) => {
    const meant = code === undefined ? character : String.fromCodePoint(Math.min(Number.parseInt(code, 16), 0xfffd));

    return /[\w-]/.test(meant) ? meant : "_";
  });
}

function holdsColor(property, value) {
  return (
    [COLOR_FUNCTION, HEX_COLOR, COLOR_NAME].some((color) => color.test(value)) ||
    (!TAKES_NO_COLOR.test(property) && SYSTEM_COLOR_NAME.test(value.replace(ADDRESS_OR_STRING, "")))
  );
}

function oneOf(names) {
  return new RegExp(`(?<![\\w-])(?:${names.join("|")})(?![\\w-])`, "i");
}

function wordsOf(names) {
  return names.trim().split(/\s+/);
}

function contentOf(file) {
  return readFileSync(join(import.meta.dirname, file), "utf8");
}
