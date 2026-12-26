import { afterEach, expect, Mock, test, vi } from "vitest";

import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "./api-errors";
import { HttpApi, SendRequest } from "./http-api";
import { aReading } from "./reading-state.test-helper";
import { aDetailedSession } from "./session-details.test-helper";
import { aList, aSession } from "./session-list.test-helper";
import { aSeries } from "./session-series.test-helper";
import { someSettings } from "./settings-overview.test-helper";
import {
  ReadingState,
  SessionDetails,
  SessionList,
  SessionSeries,
  SettingsOverview,
  StopAnswer,
} from "@claude-lens/contract";

const LIST: SessionList = aList([aSession()], "a-place");
// The server refuses a change that does not say that it is JSON.
const A_CHANGE: RequestInit = { method: "POST", headers: { "Content-Type": "application/json" } };

afterEach((): void => {
  vi.unstubAllGlobals();
});

test("the browser itself sends the requests unless told otherwise", async (): Promise<void> => {
  const asked: [string, RequestInit | undefined][] = [];
  vi.stubGlobal("fetch", function (this: unknown, address: string, options?: RequestInit): Promise<Response> {
    // The browser refuses to run its function as the method of another object.
    if (this !== undefined && this !== globalThis) {
      throw new TypeError("Illegal invocation");
    }
    asked.push([address, options]);

    return Promise.resolve(
      options === undefined
        ? new Response(JSON.stringify(LIST))
        : new Response(JSON.stringify({ stopping: true }), { status: 202 }),
    );
  });
  const api = new HttpApi();

  const list: SessionList = await api.sessions({ before: null, limit: 50 });
  await api.stop();

  expect(list).toEqual(LIST);
  expect(asked).toEqual([
    ["/api/sessions?limit=50", undefined],
    ["/api/stop", A_CHANGE],
  ]);
});

test.each([
  [null, "/api/sessions?limit=50"],
  ["a place&limit=1", "/api/sessions?limit=50&before=a+place%26limit%3D1"],
])("the sessions before %j are asked for at %s", async (before: string | null, address: string): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(200, LIST));

  const list: SessionList = await new HttpApi(send).sessions({ before, limit: 50 });

  expect(list).toEqual(LIST);
  expect(send.mock.calls).toEqual([[address, undefined]]);
});

test.each([
  ["3f9c2a71-0000-4000-8000-000000000001", "/api/sessions/3f9c2a71-0000-4000-8000-000000000001"],
  ["a/b?c#d", "/api/sessions/a%2Fb%3Fc%23d"],
])("the session %s is asked for at %s", async (id: string, address: string): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(200, aDetailedSession()));

  const details: SessionDetails | null = await new HttpApi(send).session(id);

  expect(details).toEqual(aDetailedSession());
  expect(send.mock.calls).toEqual([[address, undefined]]);
});

test("a session that the server does not know is an answer and no failure", async (): Promise<void> => {
  const api = new HttpApi(answering(404, { error: "not-found" }));

  const details: SessionDetails | null = await api.session("made-up");

  expect(details).toBeNull();
});

test.each([
  ["3f9c2a71", "/api/sessions/3f9c2a71/series?points=120"],
  ["a/b?c#d", "/api/sessions/a%2Fb%3Fc%23d/series?points=120"],
])("the series of the session %s is asked for at %s", async (id: string, address: string): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(200, aSeries([{ bite: 1000 }])));

  const series: SessionSeries | null = await new HttpApi(send).series({ id, points: 120 });

  expect(series).toEqual(aSeries([{ bite: 1000 }]));
  expect(send.mock.calls).toEqual([[address, undefined]]);
});

test("a session whose series the server does not find is an answer and no failure", async (): Promise<void> => {
  const api = new HttpApi(answering(404, { error: "not-found" }));

  const series: SessionSeries | null = await api.series({ id: "made-up", points: 500 });

  expect(series).toBeNull();
});

test("a series of another shape is told by its own error", async (): Promise<void> => {
  const api = new HttpApi(answering(200, aDetailedSession()));

  await expect(api.series({ id: "made-up", points: 500 })).rejects.toBeInstanceOf(UnexpectedAnswerError);
});

test.each<[string, number, unknown, abstract new (...values: never[]) => Error]>([
  ["another error with the status 404", 404, { error: "internal-error" }, UnexpectedAnswerError],
  ["the status 404 from something else than the server", 404, "Not Found", UnexpectedAnswerError],
  ["a history that cannot be read", 503, { error: "history-unavailable" }, HistoryUnavailableError],
  ["a failure of the server", 500, { error: "internal-error" }, ServerFailureError],
  ["a session of another shape", 200, aSession(), UnexpectedAnswerError],
])(
  "in answer to the question for a session, %s is told by its own error",
  async (
    _: string,
    status: number,
    content: unknown,
    kind: abstract new (...values: never[]) => Error,
  ): Promise<void> => {
    const api = new HttpApi(answering(status, content));

    await expect(api.session("made-up")).rejects.toBeInstanceOf(kind);
  },
);

test("the state of the reading is asked for at its own address", async (): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(200, aReading()));

  const reading: ReadingState = await new HttpApi(send).reading();

  expect(reading).toEqual(aReading());
  expect(send.mock.calls).toEqual([["/api/reading", undefined]]);
});

test("the settings are asked for at their own address", async (): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(200, someSettings()));

  const settings: SettingsOverview = await new HttpApi(send).settings();

  expect(settings).toEqual(someSettings());
  expect(send.mock.calls).toEqual([["/api/settings", undefined]]);
});

test("settings of another shape are told by their own error", async (): Promise<void> => {
  const api = new HttpApi(answering(200, aReading()));

  await expect(api.settings()).rejects.toBeInstanceOf(UnexpectedAnswerError);
});

test("the server is asked to stop with a change that says that it is JSON", async (): Promise<void> => {
  const send: Mock<SendRequest> = vi.fn<SendRequest>(answering(202, { stopping: true }));

  const answer: StopAnswer = await new HttpApi(send).stop();

  expect(answer).toEqual({ stopping: true });
  expect(send.mock.calls).toEqual([["/api/stop", A_CHANGE]]);
});

test.each([
  ["another good status", 200, { stopping: true }],
  ["another content", 202, { stopping: false }],
  ["a refusal", 415, { error: "json-only" }],
])(
  "a server that answers the wish to stop with %s has not agreed",
  async (_: string, status: number, content: object): Promise<void> => {
    const api = new HttpApi(answering(status, content));

    await expect(api.stop()).rejects.toBeInstanceOf(UnexpectedAnswerError);
  },
);

test.each<[string, number, unknown, abstract new (...values: never[]) => Error]>([
  ["a history that cannot be read", 503, { error: "history-unavailable" }, HistoryUnavailableError],
  ["a failure of the server", 500, { error: "internal-error" }, ServerFailureError],
  ["a failure of the server without a content", 500, "", ServerFailureError],
  ["a place that the server does not know", 400, { error: "bad-request", parameter: "before" }, UnknownPlaceError],
  ["another refused parameter", 400, { error: "bad-request", parameter: "limit" }, UnexpectedAnswerError],
  ["a refusal without a content", 400, "", UnexpectedAnswerError],
  ["a missing web app", 503, "The web app is not built.", UnexpectedAnswerError],
  ["another error with the status 503", 503, { error: "internal-error" }, UnexpectedAnswerError],
  ["an unknown error with the status 503", 503, { error: "made-up" }, UnexpectedAnswerError],
  ["an unknown path", 404, { error: "not-found" }, UnexpectedAnswerError],
  ["a refused request", 403, "This address answers only its own pages.", UnexpectedAnswerError],
  ["another good status", 201, LIST, UnexpectedAnswerError],
  ["a list of another shape", 200, { sessions: [{}], next: null }, UnexpectedAnswerError],
  ["a content that is no JSON", 200, "<!doctype html>", UnexpectedAnswerError],
])(
  "%s is told by its own error",
  async (
    _: string,
    status: number,
    content: unknown,
    kind: abstract new (...values: never[]) => Error,
  ): Promise<void> => {
    const api = new HttpApi(answering(status, content));

    await expect(api.sessions({ before: null, limit: 50 })).rejects.toBeInstanceOf(kind);
  },
);

test.each([
  ["cannot be reached", (): Promise<Response> => Promise.reject(new TypeError("Failed to fetch"))],
  ["stops in the middle of its answer", (): Promise<Response> => Promise.resolve(cutOffResponse())],
])("a server that %s gives no answer", async (_: string, send: SendRequest): Promise<void> => {
  const api = new HttpApi(send);

  await expect(api.sessions({ before: null, limit: 50 })).rejects.toBeInstanceOf(NoAnswerError);
});

function answering(status: number, content: unknown): SendRequest {
  const body: string = typeof content === "string" ? content : JSON.stringify(content);

  return (): Promise<Response> => Promise.resolve(new Response(body, { status }));
}

function cutOffResponse(): Response {
  const body = new ReadableStream({
    start(controller: ReadableStreamDefaultController): void {
      controller.error(new TypeError("network error"));
    },
  });

  return new Response(body, { status: 200 });
}
