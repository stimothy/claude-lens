import { expect, test } from "vitest";

import { ColorVisionModel, seenWith } from "./color-vision.test-helper";
import { LinearColor } from "./linear-color.test-helper";

// Worked out from the published matrices apart from this code. The parts of each color differ, so that two swapped
// entries of a matrix show.
test.each<[ColorVisionModel, LinearColor, LinearColor]>([
  ["protan, Machado", [0.2, 0.5, 0.8], [0.3928543, 0.4954139, 0.816764]],
  ["deutan, Machado", [0.2, 0.5, 0.8], [0.321413, 0.4301979, 0.7942108]],
  ["tritan, Machado", [0.2, 0.5, 0.8], [0.0697079, 0.5678039, 0.5897501]],
  ["tritan, Brettel", [0.8, 0.2, 0.5], [0.763182, 0.235835, 0.281267]],
  ["tritan, Brettel", [0.2, 0.5, 0.8], [0.180995, 0.518498, 0.687079]],
])("%s: %j is seen as %j", (model: ColorVisionModel, color: LinearColor, expected: LinearColor): void => {
  const seen: LinearColor = seenWith(model, color);

  expectEqualParts(seen, expected);
});

test.each<[string, LinearColor, LinearColor]>([
  ["below 0", [1, 0, 0], [0.152286, 0.114503, 0]],
  ["above 1", [0, 0, 1], [0, 0.099216, 1]],
])(
  "a part of a simulated color that lies %s is clamped",
  (_side: string, color: LinearColor, expected: LinearColor): void => {
    const seen: LinearColor = seenWith("protan, Machado", color);

    expectEqualParts(seen, expected);
  },
);

function expectEqualParts(seen: LinearColor, expected: LinearColor): void {
  for (const [index, part] of expected.entries()) {
    expect(seen[index]).toBeCloseTo(part, 7);
  }
}
