import { expect, test } from "vitest";

import { ChartRow, chartRows, TotalPoint } from "./chart-rows";

const NOTHING: TotalPoint = { time: 0, total: 0, isLeast: false };

test.each<[string, TotalPoint[], ChartRow[]]>([
  [
    "a total that is sure is one solid line",
    [NOTHING, { time: 1, total: 5, isLeast: false }],
    [
      { time: 0, sure: 0, least: null },
      { time: 1, sure: 5, least: null },
    ],
  ],
  [
    "a total that is a least one from the start is one dashed line",
    [
      { time: 0, total: 3, isLeast: true },
      { time: 1, total: 5, isLeast: true },
    ],
    [
      { time: 0, sure: null, least: 3 },
      { time: 1, sure: null, least: 5 },
    ],
  ],
  [
    "the solid line reaches to the moment of the first doubt, and the dashed one goes on from its end",
    [NOTHING, { time: 1, total: 5, isLeast: false }, { time: 9, total: 7, isLeast: true }],
    [
      { time: 0, sure: 0, least: null },
      { time: 1, sure: 5, least: null },
      { time: 9, sure: 5, least: 5 },
      { time: 9, sure: null, least: 7 },
    ],
  ],
])("%s", (_: string, points: TotalPoint[], rows: ChartRow[]): void => {
  expect(chartRows(points)).toEqual(rows);
});
