import { SeriesBucket, SeriesFigure, SessionSeries } from "@claude-lens/contract";

const START: number = Date.parse("2026-12-24T10:05:00.000Z");
const MINUTE_IN_MILLISECONDS = 60_000;
const DOLLARS_FOR_ONE_TOKEN = 5e-6;

/** What a test says of a bucket of a made-up series. */
export interface MadeUpBucket {
  /** How many calls it holds, one unless a test says otherwise. */
  calls?: number;
  /** How many of them have no price, none unless a test says otherwise. */
  callsWithoutPrice?: number;
  /** How many of them are in doubt, none unless a test says otherwise. */
  callsInDoubt?: number;
  /** The BITE of all calls in the bucket. The cost is that of a model of 5 dollars for a million tokens. */
  bite?: number;
}

/**
 * A made-up series that begins at 10:05, with one bucket after the other.
 *
 * @param buckets - The buckets, with `null` for a stretch without calls.
 * @param bucketLengthInMilliseconds - How long each is, a minute unless a test says otherwise.
 */
export function aSeries(
  buckets: (MadeUpBucket | null)[],
  bucketLengthInMilliseconds: number = MINUTE_IN_MILLISECONDS,
): SessionSeries {
  let runningBite = 0;
  const made: SeriesBucket[] = [];

  buckets.forEach((bucket: MadeUpBucket | null, index: number): void => {
    if (bucket !== null) {
      const { calls = 1, callsWithoutPrice = 0, callsInDoubt = 0, bite = 0 }: MadeUpBucket = bucket;
      const startsAt: string = momentAfter(index * bucketLengthInMilliseconds);
      runningBite += bite;
      made.push({
        startsAt,
        calls,
        callsWithoutPrice,
        callsInDoubt,
        bite: figureOf(bite, runningBite),
        costInDollars: figureOf(bite * DOLLARS_FOR_ONE_TOKEN, runningBite * DOLLARS_FOR_ONE_TOKEN),
      });
    }
  });

  return {
    axis: "time",
    from: momentAfter(0),
    to: momentAfter(buckets.length * bucketLengthInMilliseconds),
    bucketLengthInMilliseconds,
    doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
    buckets: made,
  };
}

/** The made-up series of a session that has made no call. */
export function anEmptySeries(): SessionSeries {
  return { ...aSeries([]), from: null, to: null, bucketLengthInMilliseconds: null };
}

function momentAfter(milliseconds: number): string {
  return new Date(START + milliseconds).toISOString();
}

function figureOf(sum: number, runningTotal: number): SeriesFigure {
  return { sum, highest: sum, runningTotal };
}
