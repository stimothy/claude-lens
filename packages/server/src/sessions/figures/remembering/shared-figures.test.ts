import { expect, test } from "vitest";

import { SessionChanges } from "./session-changes";
import { DatedFigures, SharedFigures } from "./shared-figures";

const NEVER: AbortSignal = new AbortController().signal;

/** A computation that a test ends when it wants. */
interface Run extends PromiseWithResolvers<string> {
  sessionId: string;
  signal: AbortSignal;
  last: DatedFigures<string> | undefined;
}

/** Figures that are texts, and every computation of them that was started. */
class MadeUpFigures {
  readonly runs: Run[] = [];
  private readonly changes = new SessionChanges();
  private readonly figures: SharedFigures<string>;

  /** Has the figures of so many sessions remembered. */
  constructor(capacity: number = 10) {
    this.figures = new SharedFigures(
      (sessionId: string, signal: AbortSignal, last: DatedFigures<string> | undefined): Promise<string> => {
        const run: Run = { sessionId, signal, last, ...Promise.withResolvers<string>() };
        this.runs.push(run);

        return run.promise;
      },
      this.changes,
      { capacity, sizeOf: (): number => 1 },
    );
  }

  noteChange(sessionId: string): void {
    this.changes.note({ sessionId, agentIds: new Set([null]) });
  }

  ask(sessionId: string = "session-1", signal: AbortSignal = NEVER): Promise<string> {
    const answer: Promise<string> = this.figures.of(sessionId, signal);
    // A test that looks at the failure later would otherwise leave it unhandled until then.
    answer.catch((): void => undefined);

    return answer;
  }

  run(index: number): Run {
    const run: Run | undefined = this.runs[index];
    if (run === undefined) {
      throw new Error(`There was no computation ${index}.`);
    }

    return run;
  }

  /** Asks and answers at once, so that the figures are remembered. */
  async remember(sessionId: string): Promise<void> {
    const answer: Promise<string> = this.ask(sessionId);
    this.runs.at(-1)?.resolve(`figures of ${sessionId}`);
    await answer;
  }
}

test("figures are worked out once and remembered", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  await madeUp.remember("session-1");

  const again: string = await madeUp.ask();

  expect(again).toBe("figures of session-1");
  expect(madeUp.runs).toHaveLength(1);
});

test("the figures of a session that has changed are worked out again, and those of another one are not", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  await madeUp.remember("session-1");
  await madeUp.remember("session-2");

  madeUp.noteChange("session-1");
  void madeUp.ask("session-1");
  await madeUp.ask("session-2");

  expect(madeUp.runs.map(({ sessionId }: Run): string => sessionId)).toEqual(["session-1", "session-2", "session-1"]);
});

test("all who ask at the same time share one computation", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const answers: Promise<string[]> = Promise.all([madeUp.ask(), madeUp.ask()]);
  madeUp.run(0).resolve("new");

  expect(await answers).toEqual(["new", "new"]);
  expect(madeUp.runs).toHaveLength(1);
});

test("figures that changed while they were worked out are answered and not given to anybody later", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const answer: Promise<string> = madeUp.ask();
  madeUp.noteChange("session-1");
  madeUp.run(0).resolve("half");
  const figures: string = await answer;
  void madeUp.ask();

  expect(figures).toBe("half");
  expect(madeUp.runs).toHaveLength(2);
});

test("whoever asks after a change waits for the running computation and shares the next one", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const before: Promise<string> = madeUp.ask();
  madeUp.noteChange("session-1");
  const after: Promise<string[]> = Promise.all([madeUp.ask(), madeUp.ask()]);
  await everythingElse();
  const runsMeanwhile: number = madeUp.runs.length;
  madeUp.run(0).resolve("half");
  await everythingElse();
  madeUp.run(1).resolve("new");

  expect(runsMeanwhile).toBe(1);
  expect(await before).toBe("half");
  expect(await after).toEqual(["new", "new"]);
  expect(await madeUp.ask()).toBe("new");
  expect(madeUp.runs).toHaveLength(2);
});

test("a change while a computation waits for its start needs no third one", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  void madeUp.ask();
  madeUp.noteChange("session-1");
  const second: Promise<string> = madeUp.ask();
  madeUp.noteChange("session-1");
  const third: Promise<string> = madeUp.ask();
  madeUp.run(0).resolve("half");
  await everythingElse();
  madeUp.run(1).resolve("new");

  expect(await Promise.all([second, third])).toEqual(["new", "new"]);
  expect(await madeUp.ask()).toBe("new");
  expect(madeUp.runs).toHaveLength(2);
});

test("a change after the waiting computation has started calls for another one", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  void madeUp.ask();
  madeUp.noteChange("session-1");
  void madeUp.ask();
  madeUp.run(0).resolve("half");
  await everythingElse();
  madeUp.noteChange("session-1");
  const last: Promise<string> = madeUp.ask();
  madeUp.run(1).resolve("half");
  await everythingElse();
  madeUp.run(2).resolve("new");

  expect(await last).toBe("new");
});

test("an asker who leaves hears the own reason, and the others still get the figures", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  const page = new AbortController();

  const leaving: Promise<string> = madeUp.ask("session-1", page.signal);
  const staying: Promise<string> = madeUp.ask();
  page.abort(new Error("The page was closed."));
  madeUp.run(0).resolve("new");

  await expect(leaving).rejects.toThrow("The page was closed.");
  expect(await staying).toBe("new");
  expect(madeUp.run(0).signal.aborted).toBe(false);
});

test("a computation is stopped when the last asker has left", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  const pages: AbortController[] = [new AbortController(), new AbortController()];

  pages.forEach(({ signal }: AbortController): void => void madeUp.ask("session-1", signal));
  pages[0]?.abort();
  const isStoppedByTheFirst: boolean = madeUp.run(0).signal.aborted;
  pages[1]?.abort();
  await everythingElse();

  expect(isStoppedByTheFirst).toBe(false);
  expect(madeUp.run(0).signal.aborted).toBe(true);
});

test("whoever asks as the last one leaves gets a fresh computation and no failure", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  const page = new AbortController();

  void madeUp.ask("session-1", page.signal);
  page.abort();
  const late: Promise<string> = madeUp.ask();
  madeUp.run(0).reject(new Error("Nobody waits for this."));
  await everythingElse();
  madeUp.run(1).resolve("new");

  expect(await late).toBe("new");
});

test("a waiting computation that everybody has left never starts, and one that is asked for again does", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  const page = new AbortController();

  void madeUp.ask("session-1");
  void madeUp.ask("session-2");
  for (const sessionId of ["session-1", "session-2"]) {
    madeUp.noteChange(sessionId);
    void madeUp.ask(sessionId, page.signal);
  }
  page.abort();
  const again: Promise<string> = madeUp.ask("session-2");
  madeUp.run(0).resolve("half");
  madeUp.run(1).resolve("half");
  await everythingElse();
  madeUp.run(2).resolve("new");

  expect(await again).toBe("new");
  expect(madeUp.runs.map(({ sessionId }: Run): string => sessionId)).toEqual(["session-1", "session-2", "session-2"]);
});

test("a failure reaches everybody who waits for it, and nobody who asked after a change", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const before: Promise<string>[] = [madeUp.ask(), madeUp.ask()];
  madeUp.noteChange("session-1");
  const after: Promise<string> = madeUp.ask();
  madeUp.run(0).reject(new Error("The history is locked."));
  await everythingElse();
  madeUp.run(1).resolve("new");

  await expect(before[0]).rejects.toThrow("The history is locked.");
  await expect(before[1]).rejects.toThrow("The history is locked.");
  expect(await after).toBe("new");
});

test("a failure is not remembered", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const failing: Promise<string> = madeUp.ask();
  madeUp.run(0).reject(new Error("The history is locked."));
  await expect(failing).rejects.toThrow("The history is locked.");
  await madeUp.remember("session-1");

  expect(await madeUp.ask()).toBe("figures of session-1");
});

test("the figures that nobody asked for the longest are forgotten when there are too many", async (): Promise<void> => {
  const madeUp = new MadeUpFigures(2);
  await madeUp.remember("session-1");
  await madeUp.remember("session-2");
  await madeUp.ask("session-1");

  await madeUp.remember("session-3");
  await madeUp.ask("session-1");
  void madeUp.ask("session-2");

  expect(madeUp.runs.slice(2).map(({ sessionId }: Run): string => sessionId)).toEqual(["session-3", "session-2"]);
});

test("a computation is handed what is remembered from the last time, with the count of the changes from its start", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();
  await madeUp.remember("session-1");

  madeUp.noteChange("session-1");
  const half: Promise<string> = madeUp.ask();
  madeUp.noteChange("session-1");
  madeUp.run(1).resolve("half");
  await half;
  void madeUp.ask();

  expect(madeUp.runs.map(({ last }: Run): DatedFigures<string> | undefined => last)).toEqual([
    undefined,
    { figures: "figures of session-1", changes: 0 },
    { figures: "half", changes: 1 },
  ]);
});

test("nothing is worked out for an asker who has already left", async (): Promise<void> => {
  const madeUp = new MadeUpFigures();

  const answer: Promise<string> = madeUp.ask("session-1", AbortSignal.abort(new Error("The page was closed.")));

  await expect(answer).rejects.toThrow("The page was closed.");
  expect(madeUp.runs).toEqual([]);
});

/** Waits until everything that can go on without a test has done so. */
async function everythingElse(): Promise<void> {
  await new Promise((resolve: (value: unknown) => void): void => {
    setImmediate(resolve);
  });
}
