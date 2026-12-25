import { expect, Mock, test, vi } from "vitest";

import { ErrorReport } from "../../disclosure";
import { SeriesRequest } from "../figures/figures-service";
import { HistoryUnavailableError } from "../history-unavailable-error";
import { OverviewController, SessionOverview } from "./overview-controller";
import { SessionList } from "@claude-lens/contract";

const NOBODY: SessionList = { sessions: [], next: null };

type MadeUpOverview = { [Name in keyof SessionOverview]: Mock<SessionOverview[Name]> };

test.each<[string, unknown, number]>([
  ["/", null, 50],
  ["/?limit=1", null, 1],
  ["/?limit=100&before=1000.7", { time: 1000, sessionKey: 7 }, 100],
  ["/?before=none.7", { time: null, sessionKey: 7 }, 50],
])(
  "%s asks for the sessions after %o, at most %i",
  async (path: string, position: unknown, limit: number): Promise<void> => {
    const overview: MadeUpOverview = madeUpOverview();

    const answer: Response = await ask(overview, path);

    expect(answer.status).toBe(200);
    expect(await answer.json()).toEqual(NOBODY);
    expect(overview.list).toHaveBeenCalledExactlyOnceWith(position, limit, expect.any(AbortSignal));
  },
);

test.each<[string, SeriesRequest]>([
  ["/a/series", { from: null, to: null, points: 500 }],
  [
    "/a/series?from=2026-01-15T10:00:00Z&to=2026-01-15T10:00:00.000Z&points=1000",
    { from: new Date("2026-01-15T10:00:00Z"), to: new Date("2026-01-15T10:00:00Z"), points: 1000 },
  ],
])("%s asks for that part of the session", async (path: string, request: SeriesRequest): Promise<void> => {
  const overview: MadeUpOverview = madeUpOverview();

  await ask(overview, path);

  expect(overview.series).toHaveBeenCalledExactlyOnceWith("a", request, expect.any(AbortSignal));
});

test("a session is asked for by the ID in the path, as it was before it was escaped", async (): Promise<void> => {
  const overview: MadeUpOverview = madeUpOverview();

  await ask(overview, "/a%2Fb%20c");

  expect(overview.details).toHaveBeenCalledExactlyOnceWith("a/b c", expect.any(AbortSignal));
});

test.each([
  ["/?limit=0", "limit"],
  ["/?limit=101", "limit"],
  ["/?limit=", "limit"],
  ["/?limit=-1", "limit"],
  ["/?limit=1.5", "limit"],
  ["/?limit=1e1", "limit"],
  ["/?limit=SECRET", "limit"],
  ["/?before=SECRET", "before"],
  ["/?before=", "before"],
  ["/a/series?points=0", "points"],
  ["/a/series?points=1001", "points"],
  ["/a/series?from=SECRET", "from"],
  ["/a/series?from=2026-01-15", "from"],
  ["/a/series?from=2026-02-30T10:00:00Z", "from"],
  ["/a/series?to=2026-01-15T10:00:00", "to"],
  ["/a/series?from=2026-01-15T10:00:01Z&to=2026-01-15T10:00:00Z", "to"],
])("%s is refused, and the answer names only the parameter", async (path: string, parameter: string): Promise<void> => {
  const overview: MadeUpOverview = madeUpOverview();

  const answer: Response = await ask(overview, path);

  expect(answer.status).toBe(400);
  expect(await answer.json()).toEqual({ error: "bad-request", parameter });
  expect(overview.list).not.toHaveBeenCalled();
  expect(overview.series).not.toHaveBeenCalled();
});

test.each(["/a", "/a/series"])("a session that is not there answers 404 at %s", async (path: string): Promise<void> => {
  const answer: Response = await ask(madeUpOverview(), path);

  expect(answer.status).toBe(404);
  expect(await answer.json()).toEqual({ error: "not-found" });
});

test.each(["/", "/a", "/a/series"])(
  "a history that cannot be used answers 503 at %s",
  async (path: string): Promise<void> => {
    const answer: Response = await ask(failingOverview(new HistoryUnavailableError("database is locked", "5")), path);

    expect(answer.status).toBe(503);
    expect(await answer.json()).toEqual({ error: "history-unavailable" });
  },
);

test("a history that cannot be used is logged once for all routes, and again when that has another cause or is news", async (): Promise<void> => {
  const locked = new HistoryUnavailableError("database is locked", "5");
  const full = new HistoryUnavailableError("database or disk is full", "13");
  const overview: MadeUpOverview = failingOverview(locked);
  const report: Mock<ErrorReport> = vi.fn();
  const routes: ReturnType<OverviewController["routes"]> = routesOf(overview, report);

  await routes.request("/");
  await routes.request("/a");
  await routes.request("/?limit=0");
  await routes.request("/a/series");
  const whileItLasts: unknown[] = report.mock.calls.flat();
  overview.details.mockRejectedValueOnce(full);
  await routes.request("/a");
  overview.list.mockResolvedValueOnce(NOBODY);
  await routes.request("/");
  overview.details.mockRejectedValueOnce(full);
  await routes.request("/a");

  expect(whileItLasts).toEqual([locked]);
  expect(report.mock.calls.flat()).toEqual([locked, full, full]);
});

test("an answer that its page no longer waits for is no failure", async (): Promise<void> => {
  const page: AbortSignal = AbortSignal.abort();

  const answer: Response = await ask(failingOverview(page.reason), "/", page);

  expect(answer.status).toBe(499);
  expect(await answer.text()).toBe("");
});

test.each<[string, AbortSignal]>([
  ["while its page waits", new AbortController().signal],
  ["after its page has left", AbortSignal.abort()],
])(
  "an error that nobody foresaw is not taken for anything else %s",
  async (_case: string, page: AbortSignal): Promise<void> => {
    const routes: ReturnType<OverviewController["routes"]> = routesOf(failingOverview(new TypeError("SECRET")));
    const unforeseen: Mock<(error: Error) => Response> = vi.fn((): Response => new Response(null, { status: 500 }));
    routes.onError(unforeseen);

    await routes.request("/", { signal: page });

    expect(unforeseen.mock.calls[0]?.[0]).toEqual(new TypeError("SECRET"));
  },
);

async function ask(overview: MadeUpOverview, path: string, signal?: AbortSignal): Promise<Response> {
  return routesOf(overview).request(path, signal === undefined ? {} : { signal });
}

function routesOf(
  overview: MadeUpOverview,
  report: ErrorReport = (): void => undefined,
): ReturnType<OverviewController["routes"]> {
  return new OverviewController(overview, report).routes();
}

function madeUpOverview(): MadeUpOverview {
  return {
    list: vi.fn<SessionOverview["list"]>().mockResolvedValue(NOBODY),
    details: vi.fn<SessionOverview["details"]>().mockResolvedValue(null),
    series: vi.fn<SessionOverview["series"]>().mockResolvedValue(null),
  };
}

function failingOverview(error: unknown): MadeUpOverview {
  return {
    list: vi.fn<SessionOverview["list"]>().mockRejectedValue(error),
    details: vi.fn<SessionOverview["details"]>().mockRejectedValue(error),
    series: vi.fn<SessionOverview["series"]>().mockRejectedValue(error),
  };
}
