import { expect, test } from "vitest";

import { LinearColor, linearColorOf, Matrix, Triple } from "./linear-color.test-helper";
import { distanceBetween, LINEAR_RGB_TO_CONES, oklabOf, XYZ_TO_CONES } from "./oklab.test-helper";

const WHITE: Triple = [1, 1, 1];

test.each<[string, Matrix, Triple, Triple]>([
  // The pairs that the post of Björn Ottosson gives to check an implementation, from https://bottosson.github.io/posts/oklab/.
  ["XYZ", XYZ_TO_CONES, [0.95, 1, 1.089], [1, 0, 0]],
  ["XYZ", XYZ_TO_CONES, [1, 0, 0], [0.45, 1.236, -0.019]],
  ["XYZ", XYZ_TO_CONES, [0, 1, 0], [0.922, -0.671, 0.263]],
  ["XYZ", XYZ_TO_CONES, [0, 0, 1], [0.153, -1.415, -0.449]],
  // The post gives none from RGB. White has to stay white, and the second pair was worked out from the published matrices
  // apart from this code.
  ["linear RGB", LINEAR_RGB_TO_CONES, WHITE, [1, 0, 0]],
  ["linear RGB", LINEAR_RGB_TO_CONES, [0.2, 0.5, 0.8], [0.766887, -0.046271, -0.077996]],
])("%s is turned into Oklab, case %#", (_space: string, toCones: Matrix, color: Triple, expected: Triple): void => {
  const lab: Triple = oklabOf(color, toCones);

  for (const [index, part] of expected.entries()) {
    expect(lab[index]).toBeCloseTo(part, 3);
  }
});

test.each<[string, string, number]>([
  ["#000000", "#ffffff", 100],
  ["#6cb2ff", "#6cb2ff", 0],
  // Worked out from the published matrices apart from this code.
  ["#508ff9", "#6cb2ff", 9.983],
])("%s and %s are %d apart", (first: string, second: string, expected: number): void => {
  const colors: [LinearColor, LinearColor] = [linearColorOf(first), linearColorOf(second)];

  const distance: number = distanceBetween(...colors);

  expect(distance).toBeCloseTo(expected, 3);
});
