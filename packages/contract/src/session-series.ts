import { PriceDoubts } from "./session-usage";

/** One figure of the calls in a bucket. */
export interface SeriesFigure {
  /** The figure of all calls in the bucket together. */
  sum: number;
  /** The highest figure that a single call in the bucket has. */
  highest: number;
  /** The figure of all calls from the start of the session to the end of the bucket, also of those before the series. */
  runningTotal: number;
}

/** The calls of one stretch of time. A call without a price adds nothing to the figures. */
export interface SeriesBucket extends PriceDoubts {
  /** When the stretch begins, in the form of ISO 8601. */
  startsAt: string;
  /** How many calls were answered in it. */
  calls: number;
  /** Their Base Input Token Equivalent. */
  bite: SeriesFigure;
  /** What their tokens cost. */
  costInDollars: SeriesFigure;
}

/** The calls of a session over time, its agents' included, gathered into stretches of the same length. */
export interface SessionSeries {
  /** What the buckets are laid along. */
  axis: "time";
  /** The first moment that the series covers, in the form of ISO 8601, or `null` for a session without calls. */
  from: string | null;
  /** The last moment that the series covers, or `null` for a session without calls. */
  to: string | null;
  /** How long each bucket is, or `null` for a session without calls. */
  bucketLengthInMilliseconds: number | null;
  /** The buckets in the order of time. One without calls is left out. */
  buckets: SeriesBucket[];
}
