import { expect, test } from "vitest";

import { FiguresService } from "../figures/figures-service";
import { CallSlice, Conversation } from "../figures/ledger/call-repository";
import { RecordedCall } from "../figures/ledger/recorded-call";
import { aRecordedCall, CATALOG } from "../figures/ledger/recorded-call.test-helper";
import { OriginalFacts, SessionExtent, SessionFacts } from "./overview-repository";
import { OverviewService } from "./overview-service";
import { RunningSessionsReading } from "./running-sessions";
import { SessionDetails, SessionList, SessionSummary } from "@claude-lens/contract";

const NEVER: AbortSignal = new AbortController().signal;
const NOBODY_RUNS: RunningSessionsReading = { sessionIds: new Set(), isComplete: true };

/** What a test puts in the place of a made-up part. */
interface MadeUpParts {
  sessions?: SessionFacts[];
  running?: RunningSessionsReading;
  extent?: Partial<SessionExtent>;
  incomplete?: string[];
  /** The calls of every session. */
  calls?: RecordedCall[];
}

test("a session is told with its title, its project, its times and its figures", async (): Promise<void> => {
  const { sessions }: SessionList = await listOf({ sessions: [facts()] });

  expect(sessions).toEqual([
    {
      id: "session-1",
      title: "Cakes",
      project: "/made-up/bakery",
      startedAt: "1970-01-01T00:00:01.000Z",
      lastActiveAt: "1970-01-01T00:00:02.000Z",
      running: "notRunning",
      models: [{ id: "claude-example-1", name: "Example 1" }],
      calls: 1,
      usage: {
        bite: 100,
        costInDollars: 0.0004,
        tokens: { uncachedInput: 100, output: 0, fiveMinuteCacheWrite: 0, oneHourCacheWrite: 0, cacheRead: 0 },
        webSearches: 0,
        callsWithoutPrice: 0,
        callsInDoubt: 0,
      },
      isIncomplete: false,
    },
  ]);
});

test("a session with rows that the history lacks is marked in the list and by itself", async (): Promise<void> => {
  const parts: MadeUpParts = { sessions: [facts()], incomplete: ["session-1"] };

  const [list, details]: [SessionList, SessionDetails | null] = [
    await listOf(parts),
    await serviceFor(parts).details("session-1", NEVER),
  ];

  expect([list.sessions[0]?.isIncomplete, details?.isIncomplete]).toEqual([true, true]);
});

test.each<[string, Partial<SessionFacts>, Partial<SessionSummary>]>([
  ["the generated title without one of the user", { customTitle: null }, { title: "Baking a cake" }],
  ["no title without either", { customTitle: null, generatedTitle: null }, { title: null }],
  [
    "the project of the folder it started in",
    { folderBeforeWorktree: null, startFolder: "/made-up/garden/.claude/worktrees/rake" },
    { project: "/made-up/garden" },
  ],
  ["no project without a folder", { folderBeforeWorktree: null, startFolder: null }, { project: null }],
  ["no times without any", { startedAt: null, lastActiveAt: null }, { startedAt: null, lastActiveAt: null }],
])(
  "a session is told with %s",
  async (_case: string, changes: Partial<SessionFacts>, expected: object): Promise<void> => {
    const { sessions }: SessionList = await listOf({ sessions: [facts(changes)] });

    expect(sessions).toMatchObject([expected]);
  },
);

test.each<[string, RunningSessionsReading, string]>([
  ["runs", { sessionIds: new Set(["session-1"]), isComplete: true }, "running"],
  ["runs, though not all are known", { sessionIds: new Set(["session-1"]), isComplete: false }, "running"],
  ["is not among those that run", { sessionIds: new Set(["session-2"]), isComplete: true }, "notRunning"],
  ["is not among those that are known to run", { sessionIds: new Set(["session-2"]), isComplete: false }, "unknown"],
])(
  "a session that %s is told so",
  async (_case: string, running: RunningSessionsReading, state: string): Promise<void> => {
    const overview: OverviewService = serviceFor({ sessions: [facts()], running });

    const list: SessionList = await overview.list(null, 1, NEVER);
    const details: SessionDetails | null = await overview.details("session-1", NEVER);

    expect([list.sessions[0]?.running, details?.running]).toEqual([state, state]);
  },
);

test.each<[string, number, string | null]>([
  ["more follow", 2, "2000.2"],
  ["it is the last one", 3, null],
  ["it is not full", 4, null],
])(
  "a page says where the next one goes on when %s",
  async (_case: string, limit: number, next: string | null): Promise<void> => {
    const sessions: SessionFacts[] = [1, 2, 3].map((key: number): SessionFacts =>
      facts({ sessionKey: key, sessionId: `session-${key}` }),
    );

    const list: SessionList = await serviceFor({ sessions }).list(null, limit, NEVER);

    expect(list.sessions).toHaveLength(Math.min(limit, 3));
    expect(list.next).toBe(next);
  },
);

test("a page that ends with a session without a time goes on after it", async (): Promise<void> => {
  const sessions: SessionFacts[] = [facts({ sessionKey: 9, lastActiveAt: null }), facts({ sessionKey: 8 })];

  expect((await serviceFor({ sessions }).list(null, 1, NEVER)).next).toBe("none.9");
});

test("a session on its own is told with its agents, its context and what is missing", async (): Promise<void> => {
  const lastMainCall: RecordedCall = aRecordedCall({
    time: new Date(7000),
    model: "claude-example-1",
    tokens: { uncachedInput: 1, output: 20, fiveMinuteCacheWrite: 300, oneHourCacheWrite: 4000, cacheRead: 50_000 },
  });

  const details: SessionDetails | null = await serviceFor({
    sessions: [facts()],
    extent: { agents: 3, lastMainCall, rowsNotUnderstood: 4 },
    calls: [aRecordedCall(), aRecordedCall({ model: "claude-unknown-1" })],
  }).details("session-1", NEVER);

  expect(details).toMatchObject({
    id: "session-1",
    calls: 2,
    agents: 3,
    // The output is told beside the context and is not a part of it.
    context: {
      answeredAt: "1970-01-01T00:00:07.000Z",
      model: { id: "claude-example-1", name: "Example 1" },
      promptTokens: 54_301,
      tokens: lastMainCall.tokens,
    },
    missingPrices: [{ unknown: "model", calls: 1 }],
    rowsNotUnderstood: 4,
  });
});

test.each<[string, OriginalFacts | null, SessionDetails["branchedFrom"]]>([
  ["the title that the user gave it", original(), { id: "session-0", title: "Rolls", isInHistory: true }],
  [
    "the generated title without one of the user",
    original({ customTitle: null }),
    { id: "session-0", title: "Baking rolls", isInHistory: true },
  ],
  [
    "its ID alone when the history does not have it",
    original({ isInHistory: false, customTitle: null, generatedTitle: null }),
    { id: "session-0", title: null, isInHistory: false },
  ],
  ["nothing when the session is no branch", null, null],
])(
  "the original of a session is told with %s",
  async (_case: string, found: OriginalFacts | null, branchedFrom: SessionDetails["branchedFrom"]): Promise<void> => {
    const parts: MadeUpParts = { sessions: [facts()], extent: { original: found } };

    const details: SessionDetails | null = await serviceFor(parts).details("session-1", NEVER);

    expect(details?.branchedFrom).toEqual(branchedFrom);
  },
);

test("a session whose main conversation made no call has no context", async (): Promise<void> => {
  const details: SessionDetails | null = await serviceFor({ sessions: [facts()] }).details("session-1", NEVER);

  expect(details?.context).toBeNull();
});

test("a session that the history does not have has neither details nor a series", async (): Promise<void> => {
  const overview: OverviewService = serviceFor({});

  expect(await overview.details("session-1", NEVER)).toBeNull();
  expect(await overview.series("session-1", { from: null, to: null, points: 1 }, NEVER)).toBeNull();
});

async function listOf(parts: MadeUpParts): Promise<SessionList> {
  return serviceFor(parts).list(null, 50, NEVER);
}

/** Makes a service over sessions that each have one call, unless a test says otherwise. */
function serviceFor({
  sessions = [],
  running = NOBODY_RUNS,
  extent = {},
  incomplete = [],
  calls = [aRecordedCall()],
}: MadeUpParts): OverviewService {
  return new OverviewService({
    history: {
      listAfter: (_position: unknown, limit: number): SessionFacts[] => sessions.slice(0, limit),
      find: (id: string): SessionFacts | null =>
        sessions.find(({ sessionId }: SessionFacts): boolean => sessionId === id) ?? null,
      extentOf: (): SessionExtent => ({
        agents: 0,
        lastMainCall: null,
        rowsNotUnderstood: 0,
        original: null,
        ...extent,
      }),
    },
    figures: new FiguresService(
      {
        conversationsOf: (): Conversation[] => [{ agentKey: 1, agentId: null }],
        sliceOf: (): CallSlice => ({ parts: [{ agentKey: 1, calls }], next: null }),
      },
      CATALOG,
      (): Promise<void> => Promise.resolve(),
    ),
    running: { now: (): Promise<RunningSessionsReading> => Promise.resolve(running) },
    catalog: CATALOG,
    incompleteSessions: (): ReadonlySet<string> => new Set(incomplete),
  });
}

function original(changes: Partial<OriginalFacts> = {}): OriginalFacts {
  return {
    sessionId: "session-0",
    isInHistory: true,
    customTitle: "Rolls",
    generatedTitle: "Baking rolls",
    ...changes,
  };
}

function facts(changes: Partial<SessionFacts> = {}): SessionFacts {
  return {
    sessionKey: 1,
    sessionId: "session-1",
    customTitle: "Cakes",
    generatedTitle: "Baking a cake",
    folderBeforeWorktree: "/made-up/bakery",
    startFolder: "/made-up/garden",
    startedAt: new Date(1000),
    lastActiveAt: new Date(2000),
    ...changes,
  };
}
