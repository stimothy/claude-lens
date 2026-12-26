import { COLOR_VISIONS, ColorVision, Theme } from "../theme-choice";
import { LinearColor, linearColorOf } from "./linear-color.test-helper";

// A string and a comment are read as a whole, because a brace in one of them opens no block.
const PARTS = /"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'|\/\*.*?\*\/|[{};]|[^{};"'/]+|\//gs;
const NAMES_A_COLOR = /^--color-|light-dark\(/;
// Light first and dark second.
const COLOR = /^--color-([\w-]+)\s*:\s*light-dark\((#[\da-f]{6}), (#[\da-f]{6})\)$/;

/** One of the eight sets of colors: all that the page shows in one theme and for one color vision. */
export interface ColorSet {
  /** The theme, which is never that of the system here. */
  theme: Exclude<Theme, "system">;
  /** Whose set it is. */
  colorVision: ColorVision;
  /** The colors by their names, which are written without "--color-". */
  colors: ReadonlyMap<string, LinearColor>;
}

interface Pair {
  colorVision: ColorVision;
  name: string;
  light: LinearColor;
  dark: LinearColor;
}

/**
 * Reads the eight sets of colors from the theme. A set for a type of color blindness holds the default colors that it does not
 * replace, as in the browser.
 *
 * @param styles - What stands in theme.css.
 * @throws {@link TypeError} if the theme names a color anywhere but in one of its four blocks of colors, such as inside
 *   `@media`, or in another way than as a pair. It would be shown at times, and no check would see it.
 */
export function colorSetsOf(styles: string): ColorSet[] {
  const pairs: Pair[] = pairsOf(styles);

  return COLOR_VISIONS.flatMap((colorVision: ColorVision): ColorSet[] => {
    const light = new Map<string, LinearColor>();
    const dark = new Map<string, LinearColor>();
    for (const shown of ["default", colorVision]) {
      for (const pair of pairs.filter((candidate: Pair): boolean => candidate.colorVision === shown)) {
        light.set(pair.name, pair.light);
        dark.set(pair.name, pair.dark);
      }
    }

    return [
      { theme: "light", colorVision, colors: light },
      { theme: "dark", colorVision, colors: dark },
    ];
  });
}

function pairsOf(styles: string): Pair[] {
  // An escape could hide a name from this and from every other check that reads the theme as a text.
  if (styles.includes("\\")) {
    throw new TypeError("The theme holds an escape. Write the character itself.");
  }

  const pairs: Pair[] = [];
  const blocks: string[] = [];
  let read = "";
  for (const [part] of styles.matchAll(PARTS)) {
    if (part === "{") {
      blocks.push(read.trim());
      read = "";
    } else if (part === "}" || part === ";") {
      if (NAMES_A_COLOR.test(read.trim())) {
        pairs.push(pairOf(read.trim(), blocks));
      }
      read = "";
      if (part === "}") {
        blocks.pop();
      }
    } else if (!part.startsWith("/*")) {
      read += part;
    }
  }

  return pairs;
}

function pairOf(declaration: string, blocks: string[]): Pair {
  const colorVision: ColorVision | undefined = COLOR_VISIONS.find(
    (known: ColorVision): boolean => blocks.length === 1 && blocks[0] === blockOf(known),
  );
  const [, name, light, dark]: string[] = COLOR.exec(declaration) ?? [];
  if (colorVision === undefined || name === undefined || light === undefined || dark === undefined) {
    throw new TypeError(`"${declaration}" in "${blocks.join(" ")}" is no pair of colors in a set of the theme.`);
  }

  return { colorVision, name, light: linearColorOf(light), dark: linearColorOf(dark) };
}

function blockOf(colorVision: ColorVision): string {
  return colorVision === "default" ? ":root" : `:root[data-color-vision="${colorVision}"]`;
}
