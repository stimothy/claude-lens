import { expect, Mock, test, vi } from "vitest";

import { ErrorReport } from "../disclosure";
import { RunningSessionsReading } from "../sessions";
import { MadeUpClock } from "../transcripts/following/made-up-clock.test-helper";
import { EventController } from "./event-controller";
import { EventHub, StreamRefusal } from "./event-hub";

const GATHERING_TIME = 1000;
const PAUSE_BETWEEN_LOOKS = 5000;
const NOBODY: RunningSessionsReading = { sessionIds: new Set(), isComplete: true };
const READING = "event: reading\ndata: {}\n\n";
const RUNNING = "event: running\ndata: {}\n\n";

/** Reads what a page gets, as soon as it gets it. */
class Listener {
  readonly heard: string[] = [];
  hasEnded = false;
  private readonly reader: ReadableStreamDefaultReader<Uint8Array>;

  constructor(body: ReadableStream<Uint8Array>) {
    this.reader = body.getReader();
    void this.listen();
  }

  leave(): Promise<void> {
    return this.reader.cancel();
  }

  private async listen(): Promise<void> {
    const decoder = new TextDecoder();
    for (;;) {
      const { done, value }: Awaited<ReturnType<typeof this.reader.read>> = await this.reader.read();
      if (done) {
        this.hasEnded = true;

        return;
      }
      this.heard.push(decoder.decode(value));
    }
  }
}

/** A hub on a clock of its own, over sessions that a test starts and ends. */
class MadeUpHub {
  readonly clock = new MadeUpClock();
  readonly report: Mock<ErrorReport> = vi.fn();
  running: RunningSessionsReading = NOBODY;
  readonly now: Mock<() => Promise<RunningSessionsReading>> = vi.fn((): Promise<RunningSessionsReading> =>
    Promise.resolve(this.running),
  );
  readonly hub = new EventHub({ clock: this.clock, running: { now: this.now }, report: this.report });

  async body(page: AbortSignal = new AbortController().signal): Promise<ReadableStream<Uint8Array>> {
    const opened: ReadableStream<Uint8Array> | StreamRefusal = await this.hub.open(page);
    if (typeof opened === "string") {
      throw new Error(`The hub refused the stream: ${opened}.`);
    }

    return opened;
  }

  async listener(): Promise<Listener> {
    return new Listener(await this.body());
  }
}

test("the first change goes out at once, and what follows within a second goes out together", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const page: Listener = await madeUp.listener();
  expect(madeUp.report).not.toHaveBeenCalled();

  madeUp.hub.tellOfSessions(["a"]);
  await madeUp.clock.pass(0);
  const atOnce: string[] = [...page.heard];
  madeUp.hub.tellOfSessions(["b"]);
  madeUp.hub.tellOfReading();
  madeUp.hub.tellOfSessions(["c", "b"]);
  await madeUp.clock.pass(GATHERING_TIME - 1);
  const beforeTheSecondIsOver: number = page.heard.length;
  await madeUp.clock.pass(1);

  expect(atOnce).toEqual([sessions("a")]);
  expect(beforeTheSecondIsOver).toBe(1);
  expect(page.heard.slice(1)).toEqual([sessions("b", "c") + READING]);
});

test("after a quiet second the next change goes out at once again", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const page: Listener = await madeUp.listener();
  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(GATHERING_TIME);
  await madeUp.clock.pass(GATHERING_TIME);

  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(0);

  expect(page.heard).toEqual([READING, READING]);
});

test("a stream hears of what changes while it is being opened", async (): Promise<void> => {
  const madeUp = new MadeUpHub();

  const opening: Promise<Listener> = madeUp.listener();
  madeUp.hub.tellOfSessions(["a"]);
  const page: Listener = await opening;
  await madeUp.clock.pass(0);

  expect(page.heard).toEqual([sessions("a")]);
});

test("a page that does not read is kept one set of what it missed", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const body: ReadableStream<Uint8Array> = await madeUp.body();

  for (let count = 0; count < 50; count += 1) {
    madeUp.hub.tellOfSessions([`session-${count}`]);
    await madeUp.clock.pass(GATHERING_TIME);
  }
  const page = new Listener(body);
  await madeUp.clock.pass(GATHERING_TIME);

  const missed: string[] = Array.from({ length: 49 }, (_: unknown, index: number): string => `session-${index + 1}`);
  expect(page.heard).toEqual([sessions("session-0"), sessions(...missed)]);
});

test("every page hears of a change, and one that has left is forgotten", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const [first, second]: [Listener, Listener] = [await madeUp.listener(), await madeUp.listener()];
  await first.leave();

  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(0);

  expect([first.heard, second.heard]).toEqual([[], [READING]]);
  expect(madeUp.report).not.toHaveBeenCalled();
});

test.each<[string, (page: AbortController, body: ReadableStream<Uint8Array>) => Promise<void> | void]>([
  [
    "cancels what it is sent",
    (_page: AbortController, body: ReadableStream<Uint8Array>): Promise<void> => body.cancel(),
  ],
  ["leaves before anybody has read", (page: AbortController): void => page.abort()],
])(
  "at most 100 streams are open, and a page that %s makes room",
  async (_case: string, leave: Leaving): Promise<void> => {
    const madeUp = new MadeUpHub();
    const page = new AbortController();
    const body: ReadableStream<Uint8Array> = await madeUp.body(page.signal);
    for (let count = 1; count < 100; count += 1) {
      await madeUp.body();
    }

    const refused: unknown = await madeUp.hub.open(page.signal);
    await leave(page, body);
    const afterwards: unknown = await madeUp.hub.open(new AbortController().signal);

    expect(refused).toBe("too-many-streams");
    expect(afterwards).toBeInstanceOf(ReadableStream);
  },
);

test("a page that has left before its stream opens takes no room", async (): Promise<void> => {
  const madeUp = new MadeUpHub();

  await madeUp.hub.open(AbortSignal.abort());

  expect(madeUp.clock.waitingTimers).toBe(0);
});

test("the end of the hub ends every stream, leaves no timer behind and refuses new ones", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const pages: Listener[] = [await madeUp.listener(), await madeUp.listener()];
  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(0);
  const timersBefore: number = madeUp.clock.waitingTimers;

  madeUp.hub.close();
  await madeUp.clock.pass(0);

  expect(timersBefore).toBe(3);
  expect(pages.map(({ hasEnded }: Listener): boolean => hasEnded)).toEqual([true, true]);
  expect(madeUp.clock.waitingTimers).toBe(0);
  expect(await madeUp.hub.open(new AbortController().signal)).toBe("stopping");
  expect(madeUp.report).not.toHaveBeenCalled();
});

test("a stream that is being opened when the hub ends has ended too", async (): Promise<void> => {
  const madeUp = new MadeUpHub();

  const opening: Promise<Listener> = madeUp.listener();
  madeUp.hub.close();
  const page: Listener = await opening;
  await madeUp.clock.pass(0);

  expect(page.hasEnded).toBe(true);
  expect(madeUp.clock.waitingTimers).toBe(0);
});

test.each<[string, RunningSessionsReading]>([
  ["a session starts", { sessionIds: new Set(["a", "b"]), isComplete: true }],
  ["a session ends", NOBODY],
  ["another one runs in its place", { sessionIds: new Set(["b"]), isComplete: true }],
  ["it can no longer be told of all", { sessionIds: new Set(["a"]), isComplete: false }],
])("pages hear within five seconds that %s", async (_case: string, next: RunningSessionsReading): Promise<void> => {
  const madeUp = new MadeUpHub();
  madeUp.running = { sessionIds: new Set(["a"]), isComplete: true };
  const page: Listener = await madeUp.listener();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  const beforeTheChange: string[] = [...page.heard];

  madeUp.running = next;
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS - 1);
  const beforeTheLook: number = page.heard.length;
  await madeUp.clock.pass(1);
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(beforeTheChange).toEqual([]);
  expect(beforeTheLook).toBe(0);
  expect(page.heard).toEqual([RUNNING]);
});

test.each<[string, RunningSessionsReading[], string[]]>([
  ["a session ran", [{ sessionIds: new Set(["a"]), isComplete: true }], [RUNNING]],
  ["a session ran, and then that it did not", [{ sessionIds: new Set(["a"]), isComplete: true }, NOBODY], [RUNNING]],
  ["nobody knew", [{ sessionIds: new Set(), isComplete: false }], [RUNNING]],
  ["nobody ran, as the look had found", [NOBODY], []],
])(
  "a page that was told between two looks that %s is corrected where it has to be",
  async (_case: string, told: RunningSessionsReading[], events: string[]): Promise<void> => {
    const madeUp = new MadeUpHub();
    const page: Listener = await madeUp.listener();
    const answers: RunningSessionsReading[] = [];
    for (const reading of told) {
      madeUp.running = reading;
      answers.push(await madeUp.hub.running.now());
    }

    madeUp.running = NOBODY;
    await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
    const afterTheNextLook: string[] = [...page.heard];
    await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

    expect(answers).toEqual(told);
    expect(afterTheNextLook).toEqual(events);
    expect(page.heard).toEqual(events);
  },
);

test("what is told while no page listens starts no look and leads to no event", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  await (await madeUp.listener()).leave();
  madeUp.now.mockClear();

  madeUp.running = { sessionIds: new Set(["a"]), isComplete: true };
  await madeUp.hub.running.now();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  const [looks, timers]: [number, number] = [madeUp.now.mock.calls.length, madeUp.clock.waitingTimers];
  madeUp.running = NOBODY;
  const page: Listener = await madeUp.listener();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  // The one is the reading for the page itself.
  expect([looks, timers]).toEqual([1, 0]);
  expect(page.heard).toEqual([]);
});

test("the order in which running sessions are found is no change", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  madeUp.running = { sessionIds: new Set(["a", "b"]), isComplete: true };
  const page: Listener = await madeUp.listener();

  madeUp.running = { sessionIds: new Set(["b", "a"]), isComplete: true };
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(page.heard).toEqual([]);
});

test("nobody looks which sessions run while no page listens", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  const looksBefore: number = madeUp.now.mock.calls.length;
  const page: Listener = await madeUp.listener();

  await page.leave();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(looksBefore).toBe(0);
  expect(madeUp.now).toHaveBeenCalledOnce();
  expect(madeUp.clock.waitingTimers).toBe(0);
});

test("a session that runs only while a page opens is told as ended to that page", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  await madeUp.listener();

  // The page asks right after its stream is open and is told that the session runs, which no regular look has seen.
  madeUp.running = { sessionIds: new Set(["a"]), isComplete: true };
  const page: Listener = await madeUp.listener();
  await madeUp.clock.pass(GATHERING_TIME);
  const whileItRuns: string[] = [...page.heard];
  madeUp.running = NOBODY;
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(whileItRuns).toEqual([RUNNING]);
  expect(page.heard).toEqual([RUNNING, RUNNING]);
});

test("looks follow each other, so that an old answer never comes after a new one", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const first: PromiseWithResolvers<RunningSessionsReading> = Promise.withResolvers<RunningSessionsReading>();
  madeUp.now.mockReturnValueOnce(first.promise);

  const opening: Promise<Listener>[] = [madeUp.listener(), madeUp.listener()];
  await madeUp.clock.pass(0);
  const looksWhileTheFirstLasts: number = madeUp.now.mock.calls.length;
  first.resolve(NOBODY);
  await Promise.all(opening);

  expect(looksWhileTheFirstLasts).toBe(1);
  expect(madeUp.now).toHaveBeenCalledTimes(2);
  expect(madeUp.clock.waitingTimers).toBe(1);
});

test("a mistake while looking is reported and does not keep a stream from opening", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const mistake = new TypeError("SECRET");
  madeUp.now.mockRejectedValueOnce(mistake);

  const page: Listener = await madeUp.listener();
  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(0);

  expect(madeUp.report).toHaveBeenCalledExactlyOnceWith(mistake);
  expect(page.heard).toEqual([READING]);
});

test("looks that fail are reported once, and the first good one tells what the pages may have missed", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const [first, second]: [TypeError, TypeError] = [new TypeError("SECRET 1"), new TypeError("SECRET 2")];
  madeUp.now.mockRejectedValueOnce(first).mockRejectedValueOnce(second);
  const page: Listener = await madeUp.listener();
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  const heardWhileTheyFail: string[] = [...page.heard];

  madeUp.running = { sessionIds: new Set(["a"]), isComplete: true };
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(madeUp.report.mock.calls).toEqual([[first]]);
  expect(heardWhileTheyFail).toEqual([]);
  expect(page.heard).toEqual([RUNNING]);
});

test("a look that fails after a good one is reported again", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const mistake = new TypeError("SECRET");
  madeUp.now.mockRejectedValueOnce(mistake).mockResolvedValueOnce(NOBODY).mockRejectedValueOnce(mistake);
  await madeUp.listener();

  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);
  await madeUp.clock.pass(PAUSE_BETWEEN_LOOKS);

  expect(madeUp.report.mock.calls).toEqual([[mistake], [mistake]]);
});

test("a stream with a mistake in it is reported and closed, and never fails", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const mistake = new TypeError("SECRET");
  const [broken, whole]: [Listener, Listener] = [await madeUp.listener(), await madeUp.listener()];
  vi.spyOn(TextEncoder.prototype, "encode").mockImplementationOnce((): never => {
    throw mistake;
  });

  madeUp.hub.tellOfReading();
  await madeUp.clock.pass(0);
  vi.restoreAllMocks();

  expect(madeUp.report).toHaveBeenCalledExactlyOnceWith(mistake);
  // A stream that fails would end the listener with an error instead.
  expect([broken.hasEnded, broken.heard]).toEqual([true, []]);
  expect([whole.hasEnded, whole.heard]).toEqual([false, [READING]]);
});

test("a page is answered with its stream, or with why there is none", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const routes: ReturnType<EventController["routes"]> = new EventController(madeUp.hub).routes();

  const opened: Response = await routes.request("/");
  madeUp.hub.close();
  const refused: Response = await routes.request("/");

  expect([opened.status, opened.headers.get("content-type")]).toEqual([200, "text/event-stream"]);
  expect(await opened.text()).toBe("");
  expect([refused.status, await refused.json()]).toEqual([503, { error: "stopping" }]);
});

test("a request for the headers alone opens no stream", async (): Promise<void> => {
  const madeUp = new MadeUpHub();
  const open: Mock<EventHub["open"]> = vi.spyOn(madeUp.hub, "open");

  const answer: Response = await new EventController(madeUp.hub).routes().request("/", { method: "HEAD" });

  expect([answer.status, answer.headers.get("content-type")]).toEqual([200, "text/event-stream"]);
  expect(open).not.toHaveBeenCalled();
});

type Leaving = (page: AbortController, body: ReadableStream<Uint8Array>) => Promise<void> | void;

function sessions(...sessionIds: string[]): string {
  return `event: sessions\ndata: ${JSON.stringify({ sessionIds })}\n\n`;
}
