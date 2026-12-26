import { LastAsked } from "./last-asked";
import { SessionChanges } from "./session-changes";
import { SharedWork } from "./shared-work";

/** Something that was worked out about a session, and how often the session had changed when that began. */
export interface DatedFigures<Figures> {
  /** What was worked out. */
  figures: Figures;
  /** The count of the changes. What has changed since then can be in the figures by half. */
  changes: number;
}

/**
 * Works out something about a session, and stops when the signal says that nobody waits for it any more. It is handed what
 * is still remembered from the last time, which can be out of date.
 */
export type Computation<Figures> = (
  sessionId: string,
  signal: AbortSignal,
  last: DatedFigures<Figures> | undefined,
) => Promise<Figures>;

/** How much is remembered. */
export interface RememberingLimit<Figures> {
  /** The most that all remembered figures may measure together. */
  capacity: number;
  /** Measures the figures of one session. */
  sizeOf: (figures: Figures) => number;
}

interface RunningWork<Figures> {
  work: SharedWork<Figures>;
  changesAtStart: number;
}

/**
 * Remembers something that was worked out about a session until the session changes, and works it out once for all who ask
 * at the same time.
 *
 * What was being worked out while the session changed can hold a part of the change. It is still handed to those who asked
 * before the change, but nobody who asks later gets it. So a session has at most one computation that runs and one that
 * waits for its end. What is out of date is given to nobody. It is only kept for the next computation to begin with.
 */
export class SharedFigures<Figures> {
  private readonly compute: Computation<Figures>;
  private readonly changes: SessionChanges;
  private readonly remembered: LastAsked<DatedFigures<Figures>>;
  private readonly running = new Map<string, RunningWork<Figures>>();
  private readonly waiting = new Map<string, SharedWork<Figures>>();

  /** Takes how to work out the figures of one session, what counts the changes of the sessions, and how much to remember. */
  constructor(compute: Computation<Figures>, changes: SessionChanges, { capacity, sizeOf }: RememberingLimit<Figures>) {
    this.compute = compute;
    this.changes = changes;
    this.remembered = new LastAsked(capacity, ({ figures }: DatedFigures<Figures>): number => sizeOf(figures));
  }

  /**
   * Gives the figures of a session as they are now, or as they were when the asker asked.
   *
   * @throws the reason of the signal if the asker leaves before.
   * @throws Whatever the computation throws.
   */
  async of(sessionId: string, signal: AbortSignal): Promise<Figures> {
    signal.throwIfAborted();
    const known: DatedFigures<Figures> | undefined = this.remembered.get(sessionId);

    return known?.changes === this.changes.countOf(sessionId) ? known.figures : this.workFor(sessionId).join(signal);
  }

  private workFor(sessionId: string): SharedWork<Figures> {
    const running: RunningWork<Figures> | undefined = this.running.get(sessionId);
    if (running === undefined) {
      const work = new SharedWork<Figures>();
      void this.run(sessionId, work);

      return work;
    }
    if (!running.work.isAbandoned && running.changesAtStart === this.changes.countOf(sessionId)) {
      return running.work;
    }

    const waiting: SharedWork<Figures> | undefined = this.waiting.get(sessionId);
    if (waiting !== undefined && !waiting.isAbandoned) {
      return waiting;
    }
    const next = new SharedWork<Figures>();
    this.waiting.set(sessionId, next);

    return next;
  }

  /** Does a piece of work, and after it each one that has come to wait meanwhile. */
  private async run(sessionId: string, first: SharedWork<Figures>): Promise<void> {
    let work: SharedWork<Figures> | undefined = first;
    while (work !== undefined) {
      await this.runOnce(sessionId, work);
      const next: SharedWork<Figures> | undefined = this.waiting.get(sessionId);
      this.waiting.delete(sessionId);
      work = next?.isAbandoned === false ? next : undefined;
    }
  }

  private async runOnce(sessionId: string, work: SharedWork<Figures>): Promise<void> {
    const changesAtStart: number = this.changes.countOf(sessionId);
    this.running.set(sessionId, { work, changesAtStart });
    await work.run(async (signal: AbortSignal): Promise<Figures> => {
      const figures: Figures = await this.compute(sessionId, signal, this.remembered.get(sessionId));
      this.remembered.put(sessionId, { figures, changes: changesAtStart });

      return figures;
    });
    this.running.delete(sessionId);
  }
}
