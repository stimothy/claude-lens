import { expect, test } from "vitest";

import { anEmptySeries, aSeries } from "../session-series.test-helper";
import { pathsIn, withValueAt } from "./broken-answers.test-helper";
import { SESSION_SERIES } from "./session-series-schema";
import { SessionSeries } from "@claude-lens/contract";

const SERIES: SessionSeries = aSeries([{ bite: 1000, callsWithoutPrice: 1 }]);

test.each([
  ["with calls", SERIES],
  ["of a session without calls", anEmptySeries()],
])("a series %s passes as it is", (_: string, series: SessionSeries): void => {
  const checked: SessionSeries = SESSION_SERIES.parse(series);

  expect(checked).toEqual(series);
});

test.each(pathsIn(SERIES))("a series without the right value at %s is refused", (path: string): void => {
  const missing: unknown = withValueAt(SERIES, path, undefined);
  const wrong: unknown = withValueAt(SERIES, path, true);

  expect(SESSION_SERIES.safeParse(missing).success).toBe(false);
  expect(SESSION_SERIES.safeParse(wrong).success).toBe(false);
});

test.each([
  ["axis", "calls"],
  ["from", "yesterday"],
  ["to", "yesterday"],
  ["buckets.0.startsAt", "yesterday"],
])("a series whose %s is %j is refused", (path: string, value: string): void => {
  const series: unknown = withValueAt(SERIES, path, value);

  expect(SESSION_SERIES.safeParse(series).success).toBe(false);
});
