import { expect, test } from "vitest";

import { anEmptySeries, aSeries } from "../../../api/session-series.test-helper";
import { Formats } from "../../../figures";
import { nothingToDraw } from "./nothing-to-draw";
import { SessionSeries } from "@claude-lens/contract";

const FORMATS = new Formats("en-US", "UTC");

test.each<[string, SessionSeries, string | null]>([
  ["no call", anEmptySeries(), "No call yet, so there is nothing to draw."],
  ["one call", { ...aSeries([{}]), to: aSeries([]).from }, "One call so far, so there is no growth to draw."],
  [
    "one call without a price",
    { ...aSeries([{ callsWithoutPrice: 1 }]), to: aSeries([]).from },
    "One call so far, so there is no growth to draw.",
  ],
  [
    "calls at one moment",
    { ...aSeries([{ calls: 2 }]), to: aSeries([]).from },
    "All calls so far were answered at the same moment, so there is no growth to draw.",
  ],
  [
    "calls within one second",
    aSeries([{}, {}], 499),
    "All calls so far were answered at the same moment, so there is no growth to draw.",
  ],
  [
    "calls of which none has a price",
    aSeries([{ calls: 2, callsWithoutPrice: 2 }, { callsWithoutPrice: 1 }]),
    "No call has a known price, so there is nothing to draw.",
  ],
  ["calls of which one has a price", aSeries([{ calls: 2, callsWithoutPrice: 1 }, { callsWithoutPrice: 1 }]), null],
  ["calls that cost nothing", aSeries([{}, {}]), null],
])(
  "what is said in place of the charts of a session with %s",
  (_: string, series: SessionSeries, text: string | null): void => {
    expect(nothingToDraw(series, FORMATS)).toBe(text);
  },
);
