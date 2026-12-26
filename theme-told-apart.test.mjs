// Holds that the colors of each of the eight sets can be told apart by the people the set is for, as
// docs/design/0010-web-app.md describes. The groups stand in color-groups.test-helper.ts, beside the theme.

import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "vitest";

import { COLOR_GROUPS, COLORS_IN_NO_GROUP } from "./packages/web/src/theme/told-apart/color-groups.test-helper.ts";
import { colorSetsOf } from "./packages/web/src/theme/told-apart/theme-sets.test-helper.ts";
import { tooClosePairs } from "./packages/web/src/theme/told-apart/told-apart.test-helper.ts";

const SETS = colorSetsOf(readFileSync(join(import.meta.dirname, "packages/web/src/theme/theme.css"), "utf8"));

test("every color of the theme is in one group or on the list of those in none", () => {
  const inTheTheme = new Set(SETS.flatMap(({ colors }) => [...colors.keys()]));

  const decided = [...COLOR_GROUPS.flat(), ...COLORS_IN_NO_GROUP.map(({ name }) => name)];

  expect(decided.toSorted()).toEqual([...inTheTheme].toSorted());
});

test.each(SETS)("the colors of each group can be told apart: $theme, $colorVision", (set) => {
  const tooClose = COLOR_GROUPS.flatMap((group) => tooClosePairs(group, set));

  expect(tooClose).toEqual([]);
});
