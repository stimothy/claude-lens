import { LinearColor, Matrix, transformed, Triple } from "./linear-color.test-helper";

// Every matrix here comes from Björn Ottosson, "A perceptual color space for image processing", 23 December 2020, with the
// matrices as he updated them on 25 January 2021: https://bottosson.github.io/posts/oklab/.

/** What the three kinds of cones in the eye take of the light of a color. */
export const LINEAR_RGB_TO_CONES: Matrix = [
  [0.4122214708, 0.5363325363, 0.0514459929],
  [0.2119034982, 0.6806995451, 0.1073969566],
  [0.0883024619, 0.2817188376, 0.6299787005],
];

/** The same for a color in CIE XYZ, the space in which the source gives its examples. */
export const XYZ_TO_CONES: Matrix = [
  [0.8189330101, 0.3618667424, -0.1288597137],
  [0.0329845436, 0.9293118715, 0.0361456387],
  [0.0482003018, 0.2643662691, 0.633851707],
];

const CONES_TO_LAB: Matrix = [
  [0.2104542553, 0.793617785, -0.0040720468],
  [1.9779984951, -2.428592205, 0.4505937099],
  [0.0259040371, 0.7827717662, -0.808675766],
];

/** How far apart two colors look: their plain distance in Oklab, times 100. Black and white are 100 apart. */
export function distanceBetween(first: LinearColor, second: LinearColor): number {
  const [lightness, greenToRed, blueToYellow]: Triple = oklabOf(first, LINEAR_RGB_TO_CONES);
  const other: Triple = oklabOf(second, LINEAR_RGB_TO_CONES);

  return 100 * Math.hypot(lightness - other[0], greenToRed - other[1], blueToYellow - other[2]);
}

/** Turns a color into Oklab, from the space that the matrix starts from. */
export function oklabOf(color: Triple, toCones: Matrix): Triple {
  const [long, middle, short]: Triple = transformed(toCones, color);

  return transformed(CONES_TO_LAB, [Math.cbrt(long), Math.cbrt(middle), Math.cbrt(short)]);
}
