/** One piece of work whose result several askers wait for. It is given up only when the last of them has left. */
export class SharedWork<Result> {
  private readonly stop = new AbortController();
  private readonly outcome: PromiseWithResolvers<Result> = Promise.withResolvers<Result>();
  private askers = 0;

  /** Tells the one who does the work when nobody waits for it any more. */
  get signal(): AbortSignal {
    return this.stop.signal;
  }

  /** Whether everybody who waited for it has left. */
  get isAbandoned(): boolean {
    return this.stop.signal.aborted;
  }

  /**
   * Waits for the result together with everybody else. Whoever leaves gets the reason of the own signal as an error, and
   * the others go on waiting.
   */
  async join(leave: AbortSignal): Promise<Result> {
    this.askers += 1;
    const hasLeft: PromiseWithResolvers<undefined> = Promise.withResolvers<undefined>();
    const onLeave = (): void => {
      this.askers -= 1;
      if (this.askers === 0) {
        this.stop.abort();
      }
      hasLeft.resolve(undefined);
    };
    leave.addEventListener("abort", onLeave, { once: true });
    try {
      await Promise.race([this.outcome.promise, hasLeft.promise]);
      leave.throwIfAborted();

      return await this.outcome.promise;
    } finally {
      leave.removeEventListener("abort", onLeave);
    }
  }

  /** Does the work and hands what comes of it to everybody who waits. It never rejects. */
  async run(work: (signal: AbortSignal) => Promise<Result>): Promise<void> {
    try {
      this.outcome.resolve(await work(this.signal));
    } catch (error: unknown) {
      this.outcome.reject(error);
    }
  }
}
