import { linearShare } from "../contrast.test-helper";

const HEX_COLOR = /^#([\da-f]{2})([\da-f]{2})([\da-f]{2})$/i;

/** Three numbers that belong together, such as the parts of a color in one color space. */
export type Triple = readonly [number, number, number];

/** Three rows, each with what it takes of the parts of a color. */
export type Matrix = readonly [Triple, Triple, Triple];

/** The red, green and blue light of a color, each from 0 to 1. The light grows evenly here, unlike in a written color. */
export type LinearColor = Triple;

/**
 * Turns a color as the theme writes it into its light.
 *
 * @throws {@link TypeError} if the color is not written as "#" and six hexadecimal digits.
 */
export function linearColorOf(hex: string): LinearColor {
  const [, red, green, blue]: string[] = HEX_COLOR.exec(hex) ?? [];
  if (red === undefined || green === undefined || blue === undefined) {
    throw new TypeError(`"${hex}" is not a color of six digits.`);
  }

  return [lightOf(red), lightOf(green), lightOf(blue)];
}

/** Turns the parts of a color into those of another color space. */
export function transformed([first, second, third]: Matrix, color: Triple): Triple {
  return [weighed(first, color), weighed(second, color), weighed(third, color)];
}

/** Adds up the parts of a color, each multiplied by its weight. */
export function weighed(weights: Triple, color: Triple): number {
  return weights[0] * color[0] + weights[1] * color[1] + weights[2] * color[2];
}

function lightOf(digits: string): number {
  return linearShare(Number.parseInt(digits, 16));
}
