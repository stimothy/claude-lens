import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { Connection, News } from "../live-updates";
import { BrowserInMemory, PageInMemory } from "./browser-in-memory.test-helper";
import { LiveEvents } from "@claude-lens/contract";

const EVERYTHING: News = { kind: "everything" };
const ANSWER_OF_THE_LEADER = 2000;
const NEXT_STREAM = 5000;
const NEXT_HELLO = 30_000;

let browser: BrowserInMemory;

beforeEach((): void => {
  vi.useFakeTimers();
  browser = new BrowserInMemory();
});

afterEach((): void => {
  vi.useRealTimers();
});

test("the first page opens the one stream, and every page asks for everything once it is open", (): void => {
  const [leader, follower]: PageInMemory[] = openPages(2);

  leader?.stream?.onOpen();

  expect(browser.pagesWithStream).toEqual([leader]);
  expect([leader?.updates.connection, follower?.updates.connection]).toEqual(["open", "open"]);
  expect([leader?.news, follower?.news]).toEqual([[EVERYTHING], [EVERYTHING]]);
});

test.each<[keyof LiveEvents, string, News]>([
  ["sessions", '{"sessionIds":["a","b"]}', { kind: "sessions", sessionIds: ["a", "b"] }],
  ["sessions", '{"sessionIds":null}', { kind: "sessions", sessionIds: null }],
  ["reading", "{}", { kind: "reading" }],
  ["running", "{}", { kind: "running" }],
  ["sessions", "{}", EVERYTHING],
  ["running", "null", EVERYTHING],
  ["reading", "", EVERYTHING],
])(
  "the event %s with the data %s reaches every page as %j",
  (kind: keyof LiveEvents, data: string, news: News): void => {
    const [leader, follower]: PageInMemory[] = openPages(2);

    leader?.stream?.onEvent(kind, data);

    expect([leader?.news, follower?.news]).toEqual([[news], [news]]);
  },
);

test("every page asks for everything again when the source has opened the stream again", (): void => {
  const [leader, follower]: PageInMemory[] = openPages(2);
  leader?.stream?.onOpen();

  leader?.stream?.onLoss(false);
  expect([leader?.updates.connection, follower?.updates.connection]).toEqual(["lost", "lost"]);
  leader?.stream?.onOpen();

  expect(browser.pagesWithStream).toEqual([leader]);
  expect([leader?.connections, follower?.connections]).toEqual([
    ["open", "lost", "open"],
    ["open", "lost", "open"],
  ]);
  expect([leader?.news, follower?.news]).toEqual([
    [EVERYTHING, EVERYTHING],
    [EVERYTHING, EVERYTHING],
  ]);
});

test("a page that comes later learns from the leader that the stream is open, and asks for everything", (): void => {
  browser.openPage().stream?.onOpen();

  const late: PageInMemory = browser.openPage();

  expect(late.updates.connection).toBe("open");
  expect(late.news).toEqual([EVERYTHING]);
});

test("the answer to another page is no news for one that knows already", (): void => {
  const [leader, follower]: PageInMemory[] = openPages(2);
  leader?.stream?.onOpen();

  browser.openPage();

  expect(follower?.news).toEqual([EVERYTHING]);
  expect(follower?.connections).toEqual(["open"]);
});

test("the next page leads when the leader is left, and every page asks for everything", (): void => {
  const [leader, next, last]: PageInMemory[] = openPages(3);
  leader?.stream?.onOpen();

  leader?.updates.leave();
  expect(browser.pagesWithStream).toEqual([next]);
  expect([next?.updates.connection, last?.updates.connection]).toEqual(["open", "open"]);
  next?.stream?.onOpen();

  expect([next?.news, last?.news]).toEqual([
    [EVERYTHING, EVERYTHING],
    [EVERYTHING, EVERYTHING],
  ]);
});

test("a page takes over from a leader that says nothing for 2 seconds", (): void => {
  const [silent, page]: PageInMemory[] = openPages(2);
  freeze(silent);

  page?.updates.greet();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER - 1);
  expect(page?.stream).toBeNull();
  // A second look at the leader does not make the page wait longer.
  page?.updates.greet();
  vi.advanceTimersByTime(1);

  expect(page?.stream).not.toBeNull();
  expect(browser.lockQueue[0]).toBe(page);
});

test("a leader that lost its place while it was frozen ends its stream, waits again and asks for everything", (): void => {
  const [silent, page]: PageInMemory[] = openPages(2);
  freeze(silent);
  page?.updates.greet();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  thaw(silent);

  expect(browser.pagesWithStream).toEqual([page]);
  expect(browser.lockQueue).toEqual([page, silent]);
  expect(silent?.news).toEqual([EVERYTHING]);
});

test("a replaced leader that nobody sees sets right what it and the others have heard of its lost stream", (): void => {
  const [replaced, leader, page]: PageInMemory[] = openPagesAndReplaceFirst();
  leader?.stream?.onOpen();

  hearAgain(replaced);
  replaced?.stream?.onLoss(false);
  expect([leader, page].map(connectionOf)).toEqual(["open", "lost"]);
  replaced?.dropLockRequest();

  expect([replaced, leader, page].map(connectionOf)).toEqual(["open", "open", "open"]);
  expect(browser.pagesWithStream).toEqual([leader]);
});

test("a replaced leader learns that the new one has lost the server meanwhile", (): void => {
  const [replaced, leader, page]: PageInMemory[] = openPagesAndReplaceFirst();
  leader?.stream?.onLoss(false);
  expect(connectionOf(replaced)).toBe("open");

  thaw(replaced);

  expect([replaced, leader, page].map(connectionOf)).toEqual(["lost", "lost", "lost"]);
});

test("a page takes over from nobody once it has heard anything of the leader", (): void => {
  const [leader, page]: PageInMemory[] = openPages(2);
  freeze(leader);
  page?.updates.greet();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER - 1);
  thaw(leader);

  leader?.stream?.onEvent("running", "{}");
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  expect(browser.pagesWithStream).toEqual([leader]);
});

test("only one of two pages takes over, because the new leader speaks before its stream is open", (): void => {
  const [silent, first, second]: PageInMemory[] = openPages(3);
  freeze(silent);
  first?.updates.greet();
  vi.advanceTimersByTime(1);
  second?.updates.greet();

  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  expect(first?.stream).not.toBeNull();
  expect(second?.openedStreams).toBe(0);
});

test.each<[string, (page: PageInMemory) => void]>([
  ["leads", (page: PageInMemory): void => page.grantLock()],
  ["is refused the lock", (page: PageInMemory): void => page.dropLockRequest("refused")],
])(
  "a page that %s after its hello waits for no leader any more",
  (_: string, answer: (page: PageInMemory) => void): void => {
    browser.answersLater = true;
    const page: PageInMemory = browser.openPage();

    answer(page);
    vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

    expect(page.openedStreams).toBe(1);
  },
);

test("a page that is left after its hello takes no lock", (): void => {
  const silent: PageInMemory = browser.openPage();
  freeze(silent);
  const page: PageInMemory = browser.openPage();

  page.updates.leave();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  expect(page.openedStreams).toBe(0);
  expect(browser.lockQueue).toEqual([silent]);
});

test("a page that is shown looks for the leader every 30 seconds", (): void => {
  const [silent, page]: PageInMemory[] = openPages(2);
  vi.advanceTimersByTime(NEXT_HELLO);
  freeze(silent);

  vi.advanceTimersByTime(NEXT_HELLO + ANSWER_OF_THE_LEADER - 1);
  expect(page?.stream).toBeNull();
  vi.advanceTimersByTime(1);

  expect(page?.stream).not.toBeNull();
});

test("a page that nobody sees looks for no leader until it is seen", (): void => {
  const silent: PageInMemory = browser.openPage();
  freeze(silent);
  const hidden: PageInMemory = browser.openPage({ isVisible: false });
  vi.advanceTimersByTime(NEXT_HELLO + ANSWER_OF_THE_LEADER);
  expect(hidden.stream).toBeNull();

  hidden.isVisible = true;
  hidden.updates.greet();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  expect(hidden.stream).not.toBeNull();
});

test("a leader looks for no leader", (): void => {
  const leader: PageInMemory = browser.openPage();

  leader.updates.greet();
  vi.advanceTimersByTime(NEXT_HELLO + ANSWER_OF_THE_LEADER);

  expect(leader.openedStreams).toBe(1);
});

test("a page whose request for the lock the browser drops asks for it again, and for everything", (): void => {
  const [leader, page]: PageInMemory[] = openPages(2);

  page?.dropLockRequest();

  expect(browser.lockQueue).toEqual([leader, page]);
  expect(page?.stream).toBeNull();
  expect(page?.news).toEqual([EVERYTHING]);
});

test("a stream whose source has given up is opened anew after 5 seconds", (): void => {
  const leader: PageInMemory = browser.openPage();

  leader.stream?.onLoss(true);
  vi.advanceTimersByTime(NEXT_STREAM - 1);
  expect(leader.openedStreams).toBe(1);
  vi.advanceTimersByTime(1);

  expect(leader.openedStreams).toBe(2);
});

test("only the leader tries its stream at once when another page is opened, and only while it is cut off", (): void => {
  const leader: PageInMemory = browser.openPage();
  browser.openPage();
  leader.updates.tellStopped();
  leader.stream?.onLoss(true);

  const late: PageInMemory = browser.openPage();
  expect(browser.pagesWithStream).toEqual([leader]);
  expect(leader.openedStreams).toBe(2);
  leader.stream?.onOpen();
  browser.openPage();
  vi.advanceTimersByTime(NEXT_STREAM);

  expect([leader, late].map(connectionOf)).toEqual(["open", "open"]);
  expect(leader.openedStreams).toBe(2);
});

test("a source that goes on trying by itself gets no second one beside it", (): void => {
  const leader: PageInMemory = browser.openPage();

  leader.stream?.onLoss(false);
  vi.advanceTimersByTime(NEXT_HELLO);

  expect(leader.openedStreams).toBe(1);
});

test("a leader that is left opens no other stream", (): void => {
  const leader: PageInMemory = browser.openPage();
  leader.stream?.onLoss(true);

  leader.updates.leave();
  vi.advanceTimersByTime(NEXT_HELLO);

  expect(leader.openedStreams).toBe(1);
  expect(vi.getTimerCount()).toBe(0);
});

test("every page knows of a stop until a stream is open, also when that is lost and another page leads", (): void => {
  const [leader, page, last]: PageInMemory[] = openPages(3);
  leader?.stream?.onOpen();

  page?.updates.tellStopped();
  leader?.stream?.onLoss(false);
  leader?.updates.leave();
  page?.stream?.onLoss(true);
  const late: PageInMemory = browser.openPage();
  const known: unknown = structuredClone([page, last, late].map((each?: PageInMemory): unknown => each?.connections));
  vi.advanceTimersByTime(NEXT_STREAM);
  page?.stream?.onOpen();

  expect(known).toEqual([["open", "stopped"], ["open", "stopped"], ["stopped"]]);
  expect([page, last, late].map((each?: PageInMemory): unknown => each?.updates.connection)).toEqual([
    "open",
    "open",
    "open",
  ]);
});

test("a page that comes later learns from the leader that the stream is lost", (): void => {
  browser.openPage().stream?.onLoss(false);

  const late: PageInMemory = browser.openPage();

  expect(late.connections).toEqual(["lost"]);
  expect(late.news).toEqual([]);
});

test.each<"channel" | "lock">(["channel", "lock"])(
  "a page without the %s of the browser has a stream of its own and takes no part",
  (without: "channel" | "lock"): void => {
    const loner: PageInMemory = browser.openPage({ without });
    const other: PageInMemory = browser.openPage();

    loner.stream?.onEvent("running", "{}");
    other.stream?.onEvent("reading", "{}");
    loner.updates.greet();
    vi.advanceTimersByTime(NEXT_HELLO + ANSWER_OF_THE_LEADER);

    expect([loner.news, other.news]).toEqual([[{ kind: "running" }], [{ kind: "reading" }]]);
    expect([loner.openedStreams, other.openedStreams]).toEqual([1, 1]);
    expect(browser.lockQueue).toEqual([other]);
  },
);

test("a page without a lock hears that another page has stopped the server", (): void => {
  const loner: PageInMemory = browser.openPage({ without: "lock" });

  browser.openPage().updates.tellStopped();

  expect(loner.updates.connection).toBe("stopped");
});

test("a message that a page does not know makes it ask for everything, and is no word of a leader", (): void => {
  const [silent, page]: PageInMemory[] = openPages(2);
  freeze(silent);
  page?.updates.greet();

  browser.carry({ kind: "made-up" });
  expect(page?.news).toEqual([EVERYTHING]);
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  expect(page?.stream).not.toBeNull();
});

test("a page that was left takes no part until it is brought back", (): void => {
  const [leader, page]: PageInMemory[] = openPages(2);

  leader?.updates.leave();
  page?.stream?.onOpen();
  browser.carry({ kind: "made-up" });
  expect(leader?.news).toEqual([]);
  expect(browser.lockQueue).toEqual([page]);
  leader?.updates.start();

  expect(leader?.updates.connection).toBe("open");
  expect(leader?.news).toEqual([EVERYTHING]);
  expect(browser.lockQueue).toEqual([page, leader]);
  expect(browser.pagesWithStream).toEqual([page]);
});

test("a function that has been called off hears nothing more", (): void => {
  const page: PageInMemory = browser.openPage();
  const hear: () => void = vi.fn<() => void>();
  const callsOff: (() => void)[] = [page.updates.onNews(hear), page.updates.onConnection(hear)];

  callsOff.forEach((callOff: () => void): void => callOff());
  page.stream?.onOpen();

  expect(hear).not.toHaveBeenCalled();
});

function openPages(count: number): PageInMemory[] {
  return Array.from({ length: count }, (): PageInMemory => browser.openPage());
}

// The first page led with an open stream until the browser stopped it, and nobody sees it. The second one leads now.
function openPagesAndReplaceFirst(): PageInMemory[] {
  const pages: PageInMemory[] = openPages(3);
  const [first, second]: PageInMemory[] = pages;
  first?.stream?.onOpen();
  if (first !== undefined) {
    first.isVisible = false;
  }
  freeze(first);
  second?.updates.greet();
  vi.advanceTimersByTime(ANSWER_OF_THE_LEADER);

  return pages;
}

function connectionOf(page?: PageInMemory): Connection | undefined {
  return page?.updates.connection;
}

function freeze(page?: PageInMemory): void {
  if (page !== undefined) {
    page.isFrozen = true;
  }
}

function hearAgain(page?: PageInMemory): void {
  if (page !== undefined) {
    page.isFrozen = false;
  }
}

// The browser tells the page now what has become of its lock meanwhile.
function thaw(page?: PageInMemory): void {
  if (page !== undefined) {
    hearAgain(page);
    if (browser.lockQueue[0] !== page) {
      page.dropLockRequest();
    }
  }
}
