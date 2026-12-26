import { ModelCatalog } from "../../pricing";
import { CallLedger, LedgerSpan } from "./ledger/call-ledger";
import { CallRepository } from "./ledger/call-repository";
import { LedgerCall } from "./ledger/ledger-call";
import { LedgerService } from "./ledger/ledger-service";
import { SessionChange, SessionChanges } from "./remembering/session-changes";
import { SharedFigures } from "./remembering/shared-figures";
import { SeriesCounter, SeriesWindow } from "./series-counter";
import { SessionFigures, UsageCounter } from "./usage-counter";
import { SessionSeries } from "@claude-lens/contract";

const SESSIONS_WITH_REMEMBERED_SUMS = 500;
const CALLS_IN_REMEMBERED_LEDGERS = 500_000;

// They take a few milliseconds.
const CALLS_COUNTED_IN_ONE_GO = 50_000;

/** Which part of a session a series is asked for. */
export interface SeriesRequest {
  /** The first moment, or `null` for that of the first call. */
  from: Date | null;
  /** The last moment, not before the first one, or `null` for that of the last call. */
  to: Date | null;
  /** The most buckets that the series may have. */
  points: number;
}

type SeriesEnds = Pick<SeriesWindow, "from" | "to">;

/** Works out what the calls of a session have used, from the calls in the history and the prices of the catalog. */
export class FiguresService {
  private readonly catalog: ModelCatalog;
  private readonly giveWay: () => Promise<void>;
  private readonly changes = new SessionChanges();
  private readonly ledgers: LedgerService;
  private readonly sums: SharedFigures<SessionFigures>;

  /**
   * Takes the port to the calls, the prices, and what lets everything else that waits for the thread run in between. A
   * test can have fewer calls remembered.
   */
  constructor(
    calls: CallRepository,
    catalog: ModelCatalog,
    giveWay: () => Promise<void>,
    callsRemembered: number = CALLS_IN_REMEMBERED_LEDGERS,
  ) {
    this.catalog = catalog;
    this.giveWay = giveWay;
    this.ledgers = new LedgerService({ calls, catalog, giveWay, changes: this.changes }, callsRemembered);
    this.sums = new SharedFigures(this.sumUp.bind(this), this.changes, {
      capacity: SESSIONS_WITH_REMEMBERED_SUMS,
      sizeOf: (): number => 1,
    });
  }

  /** Makes what is remembered of sessions out of date. The service that saves calls it together with each saving. */
  noteChanges(changes: readonly SessionChange[]): void {
    for (const change of changes) {
      this.changes.note(change);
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
   * Gathers the calls of a session into buckets of time. Those from before the series are counted too, because the running
   * totals begin with the first call.
   *
   * @throws the reason of the signal once it is aborted.
   * @throws `HistoryUnavailableError` if the history cannot be read for now.
   */
  async seriesOf(sessionId: string, request: SeriesRequest, signal: AbortSignal): Promise<SessionSeries> {
    const ledger: CallLedger = await this.ledgers.of(sessionId, signal);
    const { span }: CallLedger = ledger;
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
    const { from, to }: SeriesEnds = endsOf(request, span);
    const series = new SeriesCounter({ from, to, points: request.points });
    await this.countUntil(to.getTime(), ledger, signal, (call: LedgerCall): void => series.add(call));

    return series.soFar();
  }

  private async sumUp(sessionId: string, signal: AbortSignal): Promise<SessionFigures> {
    const usage = new UsageCounter(this.catalog);
    const ledger: CallLedger = await this.ledgers.of(sessionId, signal);
    await this.countUntil(Infinity, ledger, signal, (call: LedgerCall): void => usage.add(call));

    return usage.soFar();
  }

  /**
   * Hands over the calls of a ledger up to a moment, one conversation after the other. A ledger with very many calls does
   * not hold up everything else either.
   */
  private async countUntil(
    last: number,
    { conversations }: CallLedger,
    signal: AbortSignal,
    take: (call: LedgerCall) => void,
  ): Promise<void> {
    let counted = 0;
    for (const { calls } of conversations) {
      for (const call of calls) {
        if (call.time > last) {
          break;
        }
        take(call);
        counted += 1;
        if (counted % CALLS_COUNTED_IN_ONE_GO === 0) {
          await this.giveWay();
          signal.throwIfAborted();
        }
      }
    }
  }
}

/** A moment that is asked for can lie outside of the calls, and the other end must not be on its wrong side then. */
function endsOf({ from, to }: SeriesRequest, { first, last }: LedgerSpan): SeriesEnds {
  const end: number = to?.getTime() ?? Math.max(last, from?.getTime() ?? last);
  const start: number = from?.getTime() ?? Math.min(first, end);

  return { from: new Date(start), to: new Date(end) };
}
