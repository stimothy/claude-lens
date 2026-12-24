import { expect, test } from "vitest";

import { contrastOf } from "./contrast.test-helper";

// The figures come from the definition of contrast in WCAG 2.
test.each([
  ["rgb(0, 0, 0)", "rgb(255, 255, 255)", 21],
  ["rgb(255, 255, 255)", "rgb(0, 0, 0)", 21],
  ["rgb(118, 118, 118)", "rgb(255, 255, 255)", 4.54],
  ["rgb(255, 0, 0)", "rgb(255, 255, 255)", 4],
  ["rgb(0, 0, 255)", "rgb(255, 255, 255)", 8.59],
  ["rgb(10, 10, 10)", "rgb(0, 0, 0)", 1.06],
])("the contrast of %s on %s is %d", (color: string, background: string, expected: number): void => {
  const contrast: number = contrastOf(color, background);

  expect(contrast).toBeCloseTo(expected, 2);
});

test.each(["rgba(0, 0, 0, 0)", "color(srgb 1 1 1)", ""])("%j is no solid color", (color: string): void => {
  expect((): number => contrastOf(color, "rgb(0, 0, 0)")).toThrow(TypeError);
});
