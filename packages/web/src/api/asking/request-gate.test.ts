import { QueryClient, QueryObserver } from "@tanstack/react-query";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";

import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "../api-errors";
import { ApiInMemory } from "../api-in-memory.test-helper";
import { createQueryClient } from "./query-client";
import { RequestGate } from "./request-gate";
import { SessionList } from "@claude-lens/contract";

const LISTS: string[] = ["sessions"];
const EMPTY: SessionList = { sessions: [], next: null };
const NO_ANSWER = new NoAnswerError({ cause: new TypeError("Failed to fetch") });
const BEFORE_THE_RETRY = 4999;

let api: ApiInMemory;
let client: QueryClient;
let gate: RequestGate;
let mayAskByItself: boolean;

beforeEach((): void => {
  vi.useFakeTimers();
  api = new ApiInMemory();
  client = createQueryClient();
  mayAskByItself = true;
  gate = new RequestGate(client, (): boolean => mayAskByItself);
});

afterEach((): void => {
  client.clear();
  vi.useRealTimers();
});

describe.each([
  ["a doubt", (): void => gate.askAgain(LISTS)],
  ["an event", (): void => gate.askForNews(LISTS)],
])("%s", (_: string, raise: () => void): void => {
  test("asks at once when no request is in flight", async (): Promise<void> => {
    show("newest");
    await answer();

    raise();

    expect(api.asked).toHaveLength(2);
  });

  test("asks once more when the request in flight has its answer, however often it came", async (): Promise<void> => {
    show("newest");
    raise();
    raise();
    expect(api.inFlight).toBe(1);

    await answer();
    expect(api.inFlight).toBe(1);
    await answer();

    expect(api.asked).toHaveLength(2);
  });

  test("asks once more when the request in flight has failed", async (): Promise<void> => {
    show("newest");
    raise();

    await fail(new HistoryUnavailableError());

    expect(api.asked).toHaveLength(2);
  });

  test("does not ask for what nothing shows, also after a request that is still in flight", async (): Promise<void> => {
    const hide: () => void = show("newest");
    raise();
    hide();

    await answer();
    raise();

    expect(api.asked).toHaveLength(1);
  });

  test("asks once the answer has come when it is shown again meanwhile", async (): Promise<void> => {
    const hide: () => void = show("newest");
    hide();
    raise();
    show("newest");
    expect(api.inFlight).toBe(1);

    await answer();

    expect(api.asked).toHaveLength(2);
  });

  test("is settled by the request that starts when something is shown again", async (): Promise<void> => {
    const hide: () => void = show("newest");
    raise();
    hide();
    await answer();

    show("newest");
    await answer();

    expect(api.asked).toHaveLength(2);
    expect(api.inFlight).toBe(0);
  });

  test("reaches every shown answer whose key begins as given, and no other", async (): Promise<void> => {
    show("newest");
    show("older");
    await answer();
    await answer();

    gate.askAgain(["sessions", "older"]);
    gate.askForNews(["session"]);

    expect(client.isFetching({ queryKey: ["sessions", "older"] })).toBe(1);
    expect(client.isFetching()).toBe(1);
  });
});

test("an answer whose key begins like that of another one is asked for once", async (): Promise<void> => {
  show("newest");
  show("newest", "part");
  await answer();
  await answer();

  gate.askAgain(LISTS);
  await answer();
  await answer();

  expect(api.asked).toHaveLength(4);
  expect(api.inFlight).toBe(0);
});

test("an event does not ask while the page may not ask by itself, but a doubt does", async (): Promise<void> => {
  show("newest");
  await answer();
  mayAskByItself = false;

  gate.askForNews(LISTS);
  expect(api.asked).toHaveLength(1);
  gate.askAgain(LISTS);

  expect(api.asked).toHaveLength(2);
});

test("a wish waits when the answer comes while the page may not ask by itself", async (): Promise<void> => {
  show("newest");
  gate.askAgain(LISTS);
  mayAskByItself = false;

  await answer();

  expect(api.asked).toHaveLength(1);
});

test("an event does not ask again after the server has failed, but a doubt does", async (): Promise<void> => {
  show("newest");
  gate.askForNews(LISTS);
  await fail(new ServerFailureError());

  gate.askForNews(LISTS);
  expect(api.asked).toHaveLength(1);
  gate.askAgain(LISTS);

  expect(api.asked).toHaveLength(2);
});

test("a doubt during a request that the server fails asks once more, also when an event follows it", async (): Promise<void> => {
  show("newest");
  gate.askAgain(LISTS);
  gate.askForNews(LISTS);

  await fail(new ServerFailureError());

  expect(api.asked).toHaveLength(2);
});

test("an event asks after an answer that the page does not know", async (): Promise<void> => {
  show("newest");
  await fail(new UnexpectedAnswerError(200));

  gate.askForNews(LISTS);

  expect(api.asked).toHaveLength(2);
});

test.each([new HistoryUnavailableError(), NO_ANSWER])(
  "asks again 5 seconds after: $name",
  async (error: Error): Promise<void> => {
    show("newest");
    await fail(error);

    await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY);
    expect(api.asked).toHaveLength(1);
    await vi.advanceTimersByTimeAsync(1);
    expect(api.asked).toHaveLength(2);
    await fail(error);
    await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY + 1);

    expect(api.asked).toHaveLength(3);
  },
);

test.each([new ServerFailureError(), new UnknownPlaceError(), new UnexpectedAnswerError(200)])(
  "does not ask again by itself after: $name",
  async (error: Error): Promise<void> => {
    show("newest");
    await fail(error);

    await vi.runAllTimersAsync();

    expect(api.asked).toHaveLength(1);
  },
);

test("the retry stops when nothing shows the answer or the page may not ask by itself", async (): Promise<void> => {
  const hide: () => void = show("newest");
  show("older");
  await fail(new HistoryUnavailableError());
  await fail(new HistoryUnavailableError());
  hide();
  mayAskByItself = false;

  await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY + 1);
  mayAskByItself = true;
  await vi.runAllTimersAsync();

  expect(api.asked).toHaveLength(2);
});

test("the retry is not asked when another request has gone out since the failure", async (): Promise<void> => {
  show("newest");
  await fail(new HistoryUnavailableError());
  gate.askAgain(LISTS);
  await answer();

  await vi.runAllTimersAsync();

  expect(api.asked).toHaveLength(2);
});

test("each failure has a retry of its own time, and an older one does not come early", async (): Promise<void> => {
  show("newest");
  await fail(new HistoryUnavailableError());
  await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY);
  gate.askAgain(LISTS);
  await fail(new HistoryUnavailableError());

  await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY);
  expect(api.asked).toHaveLength(2);
  await vi.advanceTimersByTimeAsync(1);

  expect(api.asked).toHaveLength(3);
});

test("the retry leaves a request alone that is in flight when its time comes", async (): Promise<void> => {
  show("newest");
  await answer();
  gate.askAgain(LISTS);
  await fail(new HistoryUnavailableError());
  gate.askAgain(LISTS);

  await vi.advanceTimersByTimeAsync(BEFORE_THE_RETRY + 1);
  expect(api.inFlight).toBe(1);
  await answer();

  expect(api.asked).toHaveLength(3);
});

// Shows an answer as a component does, and gives back what takes it away again.
function show(...names: string[]): () => void {
  return new QueryObserver(client, {
    queryKey: [...LISTS, ...names],
    queryFn: (): Promise<SessionList> => api.sessions({ before: names.join(), limit: 50 }),
  }).subscribe((): void => undefined);
}

async function answer(): Promise<void> {
  api.answer(EMPTY);
  await vi.advanceTimersByTimeAsync(0);
}

async function fail(error: Error): Promise<void> {
  api.fail(error);
  await vi.advanceTimersByTimeAsync(0);
}
