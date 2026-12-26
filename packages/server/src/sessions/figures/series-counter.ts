import { CallCost } from "../../pricing";
import { RecordedCall } from "./ledger/recorded-call";
import { CallFigure } from "./usage-counter";
import { PriceDoubts, SeriesBucket, SeriesFigure, SessionSeries } from "@claude-lens/contract";

/** Which part of a session a series covers, and how finely. */
export interface SeriesWindow {
  /** The first moment that belongs to it. */
  from: Date;
  /** The last moment that belongs to it, which is not before the first one. */
  to: Date;
  /** The most buckets that the series may have. */
  points: number;
}

/** What the calls of one bucket add up to. */
interface BucketSums extends PriceDoubts {
  calls: number;
  sum: CallCost;
  highest: CallCost;
}

/** Gathers the calls of a session into buckets of the same length, whatever order the calls come in. */
export class SeriesCounter {
  private readonly from: Date;
  private readonly to: Date;
  private readonly bucketLength: number;
  private readonly buckets = new Map<number, BucketSums>();
  private readonly beforeTheSeries: BucketSums = emptyBucket();

  /** Lays the buckets out. They are as short as the number of points allows, and at least a millisecond long. */
  constructor({ from, to, points }: SeriesWindow) {
    this.from = from;
    this.to = to;
    // The last moment belongs to the series, so a series of one moment is a millisecond long.
    this.bucketLength = Math.ceil((to.getTime() - from.getTime() + 1) / points);
  }

  /**
   * Counts one more call, which may not be from after the series. One from before it counts in no bucket, but in the
   * running totals and in the doubts about them.
   */
  add({ time, isInDoubt }: RecordedCall, figure: CallFigure): void {
    const bucket: BucketSums = this.bucketAt(time);
    bucket.calls += 1;
    bucket.callsInDoubt += Number(isInDoubt);
    if (!figure.isKnown) {
      bucket.callsWithoutPrice += 1;

      return;
    }
    addTo(bucket.sum, figure.cost);
    bucket.highest = {
      bite: Math.max(bucket.highest.bite, figure.cost.bite),
      costInDollars: Math.max(bucket.highest.costInDollars, figure.cost.costInDollars),
    };
  }

  /** The series of all calls so far. */
  soFar(): SessionSeries {
    const { sum, callsWithoutPrice, callsInDoubt }: BucketSums = this.beforeTheSeries;
    const runningTotal: CallCost = { ...sum };

    return {
      axis: "time",
      from: this.from.toISOString(),
      to: this.to.toISOString(),
      bucketLengthInMilliseconds: this.bucketLength,
      doubtsBefore: { callsWithoutPrice, callsInDoubt },
      buckets: [...this.buckets]
        .sort(([one]: [number, BucketSums], [other]: [number, BucketSums]): number => one - other)
        .map(([index, bucket]: [number, BucketSums]): SeriesBucket => {
          addTo(runningTotal, bucket.sum);

          return this.describe(index, bucket, runningTotal);
        }),
    };
  }

  private bucketAt(time: Date): BucketSums {
    if (time < this.from) {
      return this.beforeTheSeries;
    }
    const index: number = Math.floor((time.getTime() - this.from.getTime()) / this.bucketLength);
    const bucket: BucketSums = this.buckets.get(index) ?? emptyBucket();
    this.buckets.set(index, bucket);

    return bucket;
  }

  private describe(index: number, { sum, highest, ...counts }: BucketSums, runningTotal: CallCost): SeriesBucket {
    const figure = (name: keyof CallCost): SeriesFigure => ({
      sum: sum[name],
      highest: highest[name],
      runningTotal: runningTotal[name],
    });

    return {
      startsAt: new Date(this.from.getTime() + index * this.bucketLength).toISOString(),
      ...counts,
      bite: figure("bite"),
      costInDollars: figure("costInDollars"),
    };
  }
}

function emptyBucket(): BucketSums {
  return {
    calls: 0,
    callsWithoutPrice: 0,
    callsInDoubt: 0,
    sum: { bite: 0, costInDollars: 0 },
    highest: { bite: 0, costInDollars: 0 },
  };
}

function addTo(total: CallCost, cost: CallCost): void {
  total.bite += cost.bite;
  total.costInDollars += cost.costInDollars;
}
