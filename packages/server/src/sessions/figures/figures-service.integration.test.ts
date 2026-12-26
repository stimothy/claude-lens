import { expect, test } from "vitest";

import { ApiCall } from "../calls/api-call";
import { emptyStore, Store } from "../history.test-helper";
import { SessionService } from "../session-service";
import { aCall, aSection, unknownOf } from "../transcript-section.test-helper";
import { FiguresService } from "./figures-service";
import { DatabaseCallRepository } from "./ledger/database-call-repository";
import { CATALOG } from "./ledger/recorded-call.test-helper";
import { SessionFigures } from "./usage-counter";

const NEVER: AbortSignal = new AbortController().signal;

test("what is saved through the service shows in the next sums", async (): Promise<void> => {
  const history = new History();
  history.saveCalls("a", "b");
  const before: number = await history.countCalls();

  history.saveCalls("c");

  expect([before, await history.countCalls()]).toEqual([2, 3]);
});

test("what is saved between two slices shows in the next sums, whatever the running ones have seen of it", async (): Promise<void> => {
  const history = new History();
  history.saveCalls("a", "b", "c");
  // The key of a call that is saved again stays, so that the running computation does not come to it a second time.
  history.whileOthersRun = (): void => history.saveCalls("a", "d", "e");

  const half: number = await history.countCalls();
  const whole: number = await history.countCalls();

  expect(half).toBeGreaterThanOrEqual(3);
  expect(whole).toBe(5);
});

test("a call that goes over to another agent between two slices is counted once in the next sums", async (): Promise<void> => {
  const history = new History();
  history.service.save(
    aSection({
      calls: ["a", "b", "c"].map((messageId: string): ApiCall =>
        aCall({ owner: unknownOf("session-1"), messageId, turn: null }),
      ),
    }),
  );
  history.whileOthersRun = (): void => history.saveCalls("a", "b", "c");

  await history.countCalls();

  expect(await history.countCalls()).toBe(3);
});

/** A history whose sums are worked out two calls at a time, and to which a test can save in between. */
class History {
  readonly service: SessionService;
  /** Runs once, after the first slice. */
  whileOthersRun: () => void = (): void => undefined;
  private readonly figures: FiguresService;

  constructor() {
    const { database, repository }: Store = emptyStore();
    this.figures = new FiguresService(new DatabaseCallRepository(database, 2), CATALOG, (): Promise<void> => {
      const run: () => void = this.whileOthersRun;
      this.whileOthersRun = (): void => undefined;
      run();

      return Promise.resolve();
    });
    this.service = new SessionService(repository, this.figures);
  }

  saveCalls(...names: string[]): void {
    this.service.save(aSection({ calls: names.map((messageId: string): ApiCall => aCall({ messageId, turn: null })) }));
  }

  async countCalls(): Promise<number> {
    const { calls }: SessionFigures = await this.figures.sumsOf("session-1", NEVER);

    return calls;
  }
}
