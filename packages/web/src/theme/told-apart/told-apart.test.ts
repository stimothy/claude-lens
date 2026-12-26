import { expect, test } from "vitest";

import { ColorVision } from "../theme-choice";
import { linearColorOf } from "./linear-color.test-helper";
import { ColorSet } from "./theme-sets.test-helper";
import { tooClosePairs } from "./told-apart.test-helper";

// Each pair is too close in one way of looking at it, so that none of these ways can be left out unseen. A third color stands
// between the two, so that a comparison of neighbors alone would miss them. The figures were worked out apart from this code.
test.each<[ColorVision, string, string, string[]]>([
  ["default", "#c04a30", "#d68671", ["success and action are 14.5 apart without a simulation"]],
  ["protan", "#c04a30", "#d68671", ["success and action are 14.5 apart without a simulation"]],
  ["protan", "#2cd5ae", "#d3c7e4", ["success and action are 7.6 apart as seen with protan, Machado"]],
  ["deutan", "#8e288d", "#0141c6", ["success and action are 12.3 apart as seen with deutan, Machado"]],
  ["tritan", "#ff7d72", "#dd1c28", ["success and action are 12.6 apart as seen with tritan, Machado"]],
  ["tritan", "#e3ceef", "#11ef2c", ["success and action are 12.5 apart as seen with tritan, Brettel"]],
  // Two blues, of a running session and of a link, that once stood beside each other.
  [
    "protan",
    "#508ff9",
    "#6cb2ff",
    [
      "success and action are 10.0 apart without a simulation",
      "success and action are 10.2 apart as seen with protan, Machado",
    ],
  ],
])(
  "%s: %s and %s are refused",
  (colorVision: ColorVision, success: string, action: string, expected: string[]): void => {
    const colors = new Map([
      ["error", linearColorOf("#000000")],
      ["success", linearColorOf(success)],
      ["action", linearColorOf(action)],
    ]);
    const set: ColorSet = { theme: "dark", colorVision, colors };

    const tooClose: string[] = tooClosePairs(["success", "error", "action"], set);

    expect(tooClose).toEqual(expected);
  },
);
