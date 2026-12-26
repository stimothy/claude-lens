import { TimeWindow } from "../../../charts";
import { hasUnsurePrice } from "../../session-figures";
import { CountedCalls } from "./doubts-over-time";
import { SeriesBucket, SessionSeries } from "@claude-lens/contract";

/**
 * The most stretches of time that the calls of a session are gathered into, about as many as a wide window has room for. A
 * number that follows the window would ask anew whenever it changes.
 */
export const MOST_STRETCHES = 500;

/** What the calls of a session had added up to at a moment. */
export interface TotalsAt extends CountedCalls {
  /** The moment in milliseconds. */
  time: number;
  /** How many calls were answered since the moment before it. */
  calls: number;
  /** The BITE of all calls up to this moment. */
  bite: number;
  /** What the tokens of all calls up to this moment cost. */
  costInDollars: number;
}

/** How the calls of a session added up. */
export interface CallsOverTime {
  /** The time from the first call to the last one. */
  window: TimeWindow;
  /** The totals at the start of the window and at the end of each stretch in which calls were answered. */
  totals: TotalsAt[];
}

/**
 * Puts each running total of a series at the end of its stretch of time, where it is exactly right, and adds up the doubts.
 *
 * @returns `null` for a session without calls.
 */
export function callsOverTime(series: SessionSeries): CallsOverTime | null {
  const { from, to, bucketLengthInMilliseconds, doubtsBefore, buckets }: SessionSeries = series;
  const first: SeriesBucket | undefined = buckets[0];
  if (from === null || to === null || bucketLengthInMilliseconds === null || first === undefined) {
    return null;
  }

  const window: TimeWindow = { from: Date.parse(from), to: Date.parse(to) };
  let isUnsure: boolean = hasUnsurePrice(doubtsBefore);
  let callsSoFar = 0;
  const start: TotalsAt = {
    time: window.from,
    calls: 0,
    callsSoFar,
    bite: first.bite.runningTotal - first.bite.sum,
    costInDollars: first.costInDollars.runningTotal - first.costInDollars.sum,
    isUnsure,
  };
  const ends: TotalsAt[] = buckets.map((bucket: SeriesBucket): TotalsAt => {
    isUnsure ||= hasUnsurePrice(bucket);
    callsSoFar += bucket.calls;

    return {
      time: Math.min(Date.parse(bucket.startsAt) + bucketLengthInMilliseconds, window.to),
      calls: bucket.calls,
      callsSoFar,
      bite: bucket.bite.runningTotal,
      costInDollars: bucket.costInDollars.runningTotal,
      isUnsure,
    };
  });

  return { window, totals: [start, ...ends] };
}
