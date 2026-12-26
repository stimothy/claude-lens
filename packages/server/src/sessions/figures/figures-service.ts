import { callCost, CallPrice, ModelCatalog, priceCall } from "../../pricing";
import { CallPosition, CallRepository, CallSlice, CallSpan } from "./ledger/call-repository";
import { RecordedCall } from "./ledger/recorded-call";
import { SharedFigures } from "./remembering/shared-figures";
import { SeriesCounter } from "./series-counter";
import { CallFigure, SessionFigures, UsageCounter } from "./usage-counter";
import { SessionSeries } from "@claude-lens/contract";

/** Which part of a session a series is asked for. */
export interface SeriesRequest {
  /** The first moment, or `null` for that of the first call. */
  from: Date | null;
  /** The last moment, not before the first one, or `null` for that of the last call. */
  to: Date | null;
  /** The most buckets that the series may have. */
  points: number;
}

/** Works out what the calls of a session have used, from the calls in the history and the prices of the catalog. */
export class FiguresService {
  private readonly calls: CallRepository;
  private readonly catalog: ModelCatalog;
  private readonly giveWay: () => Promise<void>;
  private readonly sums: SharedFigures<SessionFigures>;

  /**
   * Takes the port to the calls, the prices, and what lets everything else that waits for the thread run in between.
   */
  constructor(calls: CallRepository, catalog: ModelCatalog, giveWay: () => Promise<void>) {
    this.calls = calls;
    this.catalog = catalog;
    this.giveWay = giveWay;
    this.sums = new SharedFigures((sessionId: string, signal: AbortSignal): Promise<SessionFigures> =>
      this.sumUp(sessionId, signal),
    );
  }

  /** Forgets the sums of sessions. The service that saves calls it together with each saving. */
  noteChange(sessionIds: readonly string[]): void {
    for (const sessionId of sessionIds) {
      this.sums.noteChange(sessionId);
    }
  }

  /**
   * Adds up all calls of a session, or remembers what they added up to when nothing was saved for the session since.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  sumsOf(sessionId: string, signal: AbortSignal): Promise<SessionFigures> {
    return this.sums.of(sessionId, signal);
  }

  /**
   * Gathers the calls of a session into buckets of time. It goes through the calls from the first one on each time, because
   * the running totals begin there.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  async seriesOf(sessionId: string, request: SeriesRequest, signal: AbortSignal): Promise<SessionSeries> {
    const span: CallSpan | null = this.calls.spanOf(sessionId);
    if (span === null) {
      return {
        axis: "time",
        from: null,
        to: null,
        bucketLengthInMilliseconds: null,
        doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
        buckets: [],
      };
    }
    // A moment that is asked for can lie outside of the calls, and the other end must not be on its wrong side then.
    const to: Date = request.to ?? later(span.last, request.from ?? span.last);
    const from: Date = request.from ?? earlier(span.first, to);
    const series = new SeriesCounter({ from, to, points: request.points });
    await this.priceCalls(sessionId, to, signal, (call: RecordedCall, figure: CallFigure): void =>
      series.add(call, figure),
    );

    return series.soFar();
  }

  private async sumUp(sessionId: string, signal: AbortSignal): Promise<SessionFigures> {
    const usage = new UsageCounter(this.catalog);
    await this.priceCalls(sessionId, null, signal, (call: RecordedCall, figure: CallFigure): void =>
      usage.add(call, figure),
    );

    return usage.soFar();
  }

  /** Prices the calls of a session in slices, so that a session with many calls does not hold up everything else. */
  private async priceCalls(
    sessionId: string,
    until: Date | null,
    signal: AbortSignal,
    take: (call: RecordedCall, figure: CallFigure) => void,
  ): Promise<void> {
    let position: CallPosition | null = null;
    do {
      signal.throwIfAborted();
      const { calls, next }: CallSlice = this.calls.sliceOf(sessionId, position, until);
      for (const call of calls) {
        take(call, this.figureOf(call));
      }
      position = next;
      await this.giveWay();
    } while (position !== null);
  }

  private figureOf(call: RecordedCall): CallFigure {
    const price: CallPrice = priceCall(this.catalog, call);

    return price.isKnown ? { isKnown: true, cost: callCost(call.tokens, price.price) } : price;
  }
}

function earlier(one: Date, other: Date): Date {
  return one < other ? one : other;
}

function later(one: Date, other: Date): Date {
  return one > other ? one : other;
}
