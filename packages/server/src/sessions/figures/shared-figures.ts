import { SharedWork } from "./shared-work";

const MOST_REMEMBERED_SESSIONS = 500;

/** Works out something about a session, and stops when the signal says that nobody waits for it any more. */
export type Computation<Figures> = (sessionId: string, signal: AbortSignal) => Promise<Figures>;

interface RunningWork<Figures> {
  work: SharedWork<Figures>;
  changesAtStart: number;
}

/**
 * Remembers something that was worked out about a session until the session changes, and works it out once for all who ask
 * at the same time.
 *
 * What was being worked out while the session changed can hold a part of the change. It is still handed to those who asked
 * before the change, but nobody who asks later gets it, and it is not remembered. So a session has at most one computation
 * that runs and one that waits for its end.
 */
export class SharedFigures<Figures> {
  private readonly compute: Computation<Figures>;
  private readonly capacity: number;
  private readonly changes = new Map<string, number>();
  private readonly remembered = new Map<string, Figures>();
  private readonly running = new Map<string, RunningWork<Figures>>();
  private readonly waiting = new Map<string, SharedWork<Figures>>();

  /** Takes how to work out the figures of one session, and of how many sessions to remember them. */
  constructor(compute: Computation<Figures>, capacity: number = MOST_REMEMBERED_SESSIONS) {
    this.compute = compute;
    this.capacity = capacity;
  }

  /** Forgets what is known of a session. It has to be called together with whatever changes the session. */
  noteChange(sessionId: string): void {
    this.changes.set(sessionId, this.changesOf(sessionId) + 1);
    this.remembered.delete(sessionId);
  }

  /**
   * Gives the figures of a session as they are now, or as they were when the asker asked.
   *
   * @throws the reason of the signal if the asker leaves before.
   * @throws Whatever the computation throws.
   */
  async of(sessionId: string, signal: AbortSignal): Promise<Figures> {
    signal.throwIfAborted();
    const known: Figures | undefined = this.recall(sessionId);

    return known ?? this.workFor(sessionId).join(signal);
  }

  private recall(sessionId: string): Figures | undefined {
    const known: Figures | undefined = this.remembered.get(sessionId);
    if (known !== undefined) {
      this.remember(sessionId, known);
    }

    return known;
  }

  /** Remembers the figures as those that were asked for last, and forgets the ones that nobody asked for the longest. */
  private remember(sessionId: string, figures: Figures): void {
    this.remembered.delete(sessionId);
    this.remembered.set(sessionId, figures);
    const [longestUnasked]: MapIterator<string> = this.remembered.keys();
    if (this.remembered.size > this.capacity && longestUnasked !== undefined) {
      this.remembered.delete(longestUnasked);
    }
  }

  private workFor(sessionId: string): SharedWork<Figures> {
    const running: RunningWork<Figures> | undefined = this.running.get(sessionId);
    if (running === undefined) {
      const work = new SharedWork<Figures>();
      void this.run(sessionId, work);

      return work;
    }
    if (!running.work.isAbandoned && running.changesAtStart === this.changesOf(sessionId)) {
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
    const changesAtStart: number = this.changesOf(sessionId);
    this.running.set(sessionId, { work, changesAtStart });
    await work.run(async (signal: AbortSignal): Promise<Figures> => {
      const figures: Figures = await this.compute(sessionId, signal);
      if (this.changesOf(sessionId) === changesAtStart) {
        this.remember(sessionId, figures);
      }

      return figures;
    });
    this.running.delete(sessionId);
  }

  private changesOf(sessionId: string): number {
    return this.changes.get(sessionId) ?? 0;
  }
}
