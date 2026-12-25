import { expect, test } from "vitest";

import { DistinctMoments } from "./distinct-moments";

const AMERICAN = new DistinctMoments("en-US", "UTC");
const NEW_YORK = new DistinctMoments("en-US", "America/New_York");
const GERMAN = new DistinctMoments("de-DE", "Europe/Berlin");

test.each([
  ["only the time on one day", ["2026-12-24T10:05:12Z", "2026-12-24T12:15:00Z"], ["10:05 AM", "12:15 PM"]],
  ["the seconds within a minute", ["2026-12-24T10:05:12Z", "2026-12-24T10:05:42Z"], ["10:05:12 AM", "10:05:42 AM"]],
  [
    "the seconds when only two of them share a minute",
    ["2026-12-24T10:05:12Z", "2026-12-24T10:05:42Z", "2026-12-24T10:07:00Z"],
    ["10:05:12 AM", "10:05:42 AM", "10:07:00 AM"],
  ],
  [
    "the day as well on two days",
    ["2026-12-24T23:30:00Z", "2026-12-25T00:30:00Z"],
    ["Dec 24, 11:30 PM", "Dec 25, 12:30 AM"],
  ],
  [
    "the day and the seconds around midnight",
    ["2026-12-24T23:59:50Z", "2026-12-25T00:00:10Z", "2026-12-25T00:00:30Z"],
    ["Dec 24, 11:59:50 PM", "Dec 25, 12:00:10 AM", "Dec 25, 12:00:30 AM"],
  ],
  [
    "the year as well after a year",
    ["2025-12-24T10:05:00Z", "2026-12-24T10:05:00Z"],
    ["Dec 24, 2025, 10:05 AM", "Dec 24, 2026, 10:05 AM"],
  ],
])(
  "times are written with as little as tells them apart: %s",
  (_: string, moments: string[], texts: string[]): void => {
    expect(AMERICAN.times(moments.map(Date.parse))).toEqual(texts);
  },
);

test.each([
  ["the time below a day", ["2026-12-24T10:05:00Z", "2026-12-25T10:04:59Z"], ["Dec 24, 10:05 AM", "Dec 25, 10:04 AM"]],
  ["the time within a day", ["2026-12-24T10:05:00Z", "2026-12-24T12:05:00Z"], ["10:05 AM", "12:05 PM"]],
  ["only the day from a day on", ["2026-12-24T10:05:00Z", "2026-12-25T10:05:00Z"], ["Dec 24", "Dec 25"]],
  [
    "the time when only two of them are closer than a day",
    ["2026-12-24T10:05:00Z", "2026-12-26T10:05:00Z", "2026-12-26T12:05:00Z"],
    ["Dec 24, 10:05 AM", "Dec 26, 10:05 AM", "Dec 26, 12:05 PM"],
  ],
  [
    "the year as well when the day alone does not tell them apart",
    ["2026-12-24T10:05:00Z", "2027-12-24T10:04:59Z"],
    ["Dec 24, 2026", "Dec 24, 2027"],
  ],
  ["only the day across a new year", ["2026-12-30T10:05:00Z", "2027-01-02T10:05:00Z"], ["Dec 30", "Jan 2"]],
  ["the year as well after a year", ["2025-12-24T10:05:00Z", "2026-12-29T10:05:00Z"], ["Dec 24, 2025", "Dec 29, 2026"]],
])(
  "the labels of an axis need no time where the day tells them apart: %s",
  (_: string, moments: string[], texts: string[]): void => {
    expect(AMERICAN.labels(moments.map(Date.parse))).toEqual(texts);
  },
);

// The clocks of New York go back at 6:00 in UTC on this day, so the hour from 1:00 to 2:00 comes twice there.
test.each([
  ["the ends of an hour that read alike", ["05:30:00", "06:30:00"], ["1:30 AM EDT", "1:30 AM EST"]],
  [
    "times that would seem to go back",
    ["04:30:00", "05:45:00", "06:15:00", "07:30:00"],
    ["12:30 AM EDT", "1:45 AM EDT", "1:15 AM EST", "2:30 AM EST"],
  ],
  ["one time that comes twice, beside one that does not", ["06:59:59", "07:59:00"], ["1:59 AM EST", "2:59 AM EST"]],
  ["seconds of that hour", ["05:30:10", "05:30:40"], ["1:30:10 AM EDT", "1:30:40 AM EDT"]],
  ["times before that hour", ["04:00:00", "04:59:59"], ["12:00 AM", "12:59 AM"]],
  ["times after that hour", ["07:00:00", "08:00:00"], ["2:00 AM", "3:00 AM"]],
])(
  "the time zone is named where the clock shows a time twice: %s",
  (_: string, times: string[], texts: string[]): void => {
    const moments: number[] = times.map((time: string): number => Date.parse(`2026-11-01T${time}Z`));

    expect(NEW_YORK.times(moments)).toEqual(texts);
    expect(NEW_YORK.labels(moments)).toEqual(texts);
  },
);

test.each([
  [
    "half an hour, on Lord Howe Island",
    "Australia/Lord_Howe",
    ["2026-04-04T14:45:00Z", "2026-04-04T15:15:00Z"],
    ["1:45 AM GMT+11", "1:45 AM GMT+10:30"],
  ],
  [
    "two hours, at the station Troll",
    "Antarctica/Troll",
    ["2026-10-25T00:30:00Z", "2026-10-25T02:30:00Z"],
    ["2:30 AM GMT+2", "2:30 AM GMT"],
  ],
  [
    "three hours, at the station Casey",
    "Antarctica/Casey",
    ["2012-02-21T15:30:00Z", "2012-02-21T18:30:00Z"],
    ["2:30 AM GMT+11", "2:30 AM GMT+8"],
  ],
])(
  "the time zone is named as well where the clocks go back by %s",
  (_: string, timeZone: string, times: string[], texts: string[]): void => {
    expect(new DistinctMoments("en-US", timeZone).times(times.map(Date.parse))).toEqual(texts);
  },
);

test("moments within the same second are written alike", (): void => {
  const moment: number = Date.parse("2026-12-24T10:05:12.100Z");

  expect(AMERICAN.times([moment, moment + 800])).toEqual(["10:05:12 AM", "10:05:12 AM"]);
  expect(AMERICAN.labels([moment, moment + 800])).toEqual(["10:05:12 AM", "10:05:12 AM"]);
});

test("the labels follow the language and the time zone", (): void => {
  const moments: number[] = ["2026-12-24T23:30:00Z", "2026-12-25T23:30:00Z"].map(Date.parse);

  expect(GERMAN.labels(moments)).toEqual(["25. Dez.", "26. Dez."]);
  expect(GERMAN.times(moments)).toEqual(["25. Dez., 0:30", "26. Dez., 0:30"]);
});
