import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { ModelCatalog } from "../../pricing";
import { catalogWithPrices, datedPrice } from "../../pricing/catalog/model-catalog.test-helper";
import { ApiCall } from "../calls/api-call";
import { FactOwner } from "../fact-owner";
import { emptyStore, Store } from "../history.test-helper";
import { DatabaseOverviewRepository } from "../overview/database-overview-repository";
import { OverviewController } from "../overview/overview-controller";
import { OverviewService } from "../overview/overview-service";
import { RunningSessionsReading } from "../overview/running-sessions";
import { SessionService } from "../session-service";
import {
  aCall,
  AGENT,
  agentOf,
  aMessage,
  aProgress,
  aSection,
  aStart,
  aTitle,
  aTurn,
  MAIN,
  mainOf,
  UNKNOWN,
} from "../transcript-section.test-helper";
import { FiguresService } from "./figures-service";
import { DatabaseCallRepository } from "./ledger/database-call-repository";
import { SessionFigures } from "./usage-counter";
import { SessionDetails, SessionList, SessionSeries, SessionSummary } from "@claude-lens/contract";

const BRANCH: FactOwner = mainOf("session-2");
const CATALOG: ModelCatalog = catalogWithPrices(
  datedPrice({ multipliers: { fastMode: 2, usProcessing: 1.1 } }),
  datedPrice({
    appliesFrom: new Date(6000),
    baseInputPriceInDollarsPerMillionTokens: 3,
    largePrompt: { abovePromptTokens: 1000, baseInputPriceInDollarsPerMillionTokens: 7 },
  }),
);

const BRANCH_SUMMARY: SessionSummary = {
  id: "session-2",
  title: null,
  project: "/made-up/bakery",
  startedAt: "1970-01-01T00:00:08.000Z",
  lastActiveAt: "1970-01-01T00:00:09.000Z",
  running: "notRunning",
  models: [{ id: "claude-example-1", name: "Example 1" }],
  calls: 2,
  usage: {
    bite: 46.8,
    costInDollars: 0.0001404,
    tokens: { uncachedInput: 2, output: 4, fiveMinuteCacheWrite: 6, oneHourCacheWrite: 8, cacheRead: 13 },
    webSearches: 3,
    callsWithoutPrice: 0,
    callsInDoubt: 0,
  },
  isIncomplete: false,
};

const SUMMARY: SessionSummary = {
  id: "session-1",
  title: "Cakes",
  project: "/made-up/bakery",
  startedAt: "1970-01-01T00:00:00.400Z",
  lastActiveAt: "1970-01-01T00:00:07.000Z",
  running: "notRunning",
  models: [
    { id: "claude-example-1", name: "Example 1" },
    { id: "claude-unheard-of-1", name: null },
  ],
  calls: 11,
  usage: {
    bite: 409.15000000000003,
    costInDollars: 0.00238502,
    tokens: { uncachedInput: 11, output: 22, fiveMinuteCacheWrite: 33, oneHourCacheWrite: 44, cacheRead: 2047 },
    webSearches: 2,
    callsWithoutPrice: 2,
    callsInDoubt: 2,
  },
  isIncomplete: false,
};

const LIST: SessionList = { sessions: [BRANCH_SUMMARY, SUMMARY], next: null };

const DETAILS: SessionDetails = {
  ...SUMMARY,
  agents: 2,
  context: {
    answeredAt: "1970-01-01T00:00:07.000Z",
    model: { id: "claude-example-1", name: "Example 1" },
    promptTokens: 9,
    tokens: { uncachedInput: 1, output: 2, fiveMinuteCacheWrite: 3, oneHourCacheWrite: 4, cacheRead: 1 },
  },
  missingPrices: [
    { unknown: "model", calls: 1 },
    { unknown: "serviceTier", calls: 1 },
  ],
  rowsNotUnderstood: 0,
  branchedFrom: null,
};

const WHOLE_SERIES: SessionSeries = {
  axis: "time",
  from: "1970-01-01T00:00:00.500Z",
  to: "1970-01-01T00:00:07.000Z",
  bucketLengthInMilliseconds: 3251,
  doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
  buckets: [
    {
      startsAt: "1970-01-01T00:00:00.500Z",
      calls: 5,
      callsWithoutPrice: 1,
      callsInDoubt: 0,
      bite: { sum: 93.5, highest: 23.65, runningTotal: 93.5 },
      costInDollars: { sum: 0.0004678, highest: 0.0001876, runningTotal: 0.0004678 },
    },
    {
      startsAt: "1970-01-01T00:00:03.751Z",
      calls: 6,
      callsWithoutPrice: 1,
      callsInDoubt: 2,
      bite: { sum: 315.65000000000003, highest: 222.75, runningTotal: 409.15000000000003 },
      costInDollars: { sum: 0.0019172200000000003, highest: 0.00155925, runningTotal: 0.0023850200000000003 },
    },
  ],
};

const PART_OF_THE_SERIES: SessionSeries = {
  axis: "time",
  from: "1970-01-01T00:00:04.001Z",
  to: "1970-01-01T00:00:06.600Z",
  bucketLengthInMilliseconds: 650,
  doubtsBefore: { callsWithoutPrice: 2, callsInDoubt: 1 },
  buckets: [
    {
      startsAt: "1970-01-01T00:00:04.651Z",
      calls: 2,
      callsWithoutPrice: 0,
      callsInDoubt: 1,
      bite: { sum: 46.5, highest: 23.45, runningTotal: 163.55 },
      costInDollars: {
        sum: 0.00019522000000000002,
        highest: 0.00010142000000000001,
        runningTotal: 0.0007572200000000001,
      },
    },
    {
      startsAt: "1970-01-01T00:00:05.951Z",
      calls: 1,
      callsWithoutPrice: 0,
      callsInDoubt: 0,
      bite: { sum: 222.75, highest: 222.75, runningTotal: 386.3 },
      costInDollars: { sum: 0.00155925, highest: 0.00155925, runningTotal: 0.00231647 },
    },
  ],
};

const SERIES_OF_THE_BRANCH: SessionSeries = {
  axis: "time",
  from: "1970-01-01T00:00:08.000Z",
  to: "1970-01-01T00:00:09.000Z",
  bucketLengthInMilliseconds: 1001,
  doubtsBefore: { callsWithoutPrice: 0, callsInDoubt: 0 },
  buckets: [
    {
      startsAt: "1970-01-01T00:00:08.000Z",
      calls: 2,
      callsWithoutPrice: 0,
      callsInDoubt: 0,
      bite: { sum: 46.8, highest: 23.45, runningTotal: 46.8 },
      costInDollars: { sum: 0.0001404, highest: 0.00007034999999999999, runningTotal: 0.0001404 },
    },
  ],
};

type Routes = ReturnType<OverviewController["routes"]>;

// The digits at the end of a sum depend on the order in which the calls are added up, so they are held here too.
test.each<[string, SessionDetails | SessionList | SessionSeries]>([
  ["/", LIST],
  ["/session-1", DETAILS],
  ["/session-1/series?points=2", WHOLE_SERIES],
  ["/session-1/series?points=4&from=1970-01-01T00:00:04.001Z&to=1970-01-01T00:00:06.600Z", PART_OF_THE_SERIES],
  ["/session-2/series?points=1", SERIES_OF_THE_BRANCH],
])("%s is answered with the same bytes each time", async (path: string, expected: unknown): Promise<void> => {
  const routes: Routes = routesOfAFullHistory();

  const first: string = await (await routes.request(path)).text();
  const second: string = await (await routes.request(path)).text();

  expect(first).toBe(JSON.stringify(expected));
  expect(second).toBe(first);
});

// What is taken over from the last ledger has to stand where a new one has it, or the last digits differ.
test("after each saving, the answers have the same bytes as those of a server that remembers nothing", async (): Promise<void> => {
  const { database, repository }: Store = emptyStore();
  const figures: FiguresService = figuresOver(database);
  const service = new SessionService(repository, figures);
  saveEverything(service);
  const answers: string[] = [await sumsAndSeriesOf(figures)];
  const expected: string[] = [await sumsAndSeriesOf(figuresOver(database))];

  for (const call of [
    callOf(MAIN, "main-2", 2500, 70, { webSearches: 2 }),
    callOf(AGENT, "baker-4", 6800, 11),
    callOf(agentOf("session-1", "agent-2"), "of-nobody", 4000, 8, { unknownUsageParts: ["usage.new"] }),
  ]) {
    service.save(aSection({ calls: [call] }));
    answers.push(await sumsAndSeriesOf(figures));
    expected.push(await sumsAndSeriesOf(figuresOver(database)));
  }

  expect(answers).toEqual(expected);
});

/** The routes over a history with a session and its branch, whose calls have everything that a figure can depend on. */
function routesOfAFullHistory(): Routes {
  const { database, repository }: Store = emptyStore();
  const figures: FiguresService = figuresOver(database);
  saveEverything(new SessionService(repository, figures));
  const overview = new OverviewService({
    history: new DatabaseOverviewRepository(database),
    figures,
    running: {
      now: (): Promise<RunningSessionsReading> => Promise.resolve({ sessionIds: new Set(), isComplete: true }),
    },
    catalog: CATALOG,
    incompleteSessions: (): ReadonlySet<string> => new Set(),
  });

  return new OverviewController(overview, (error: unknown): void => {
    throw error;
  }).routes();
}

function figuresOver(database: DatabaseSync): FiguresService {
  // A slice then ends inside a conversation, between two of them and between two calls of the same time.
  const calls = new DatabaseCallRepository(database, 3);

  return new FiguresService(calls, CATALOG, (): Promise<void> => Promise.resolve());
}

async function sumsAndSeriesOf(figures: FiguresService): Promise<string> {
  const { signal }: AbortController = new AbortController();
  const sums: SessionFigures = await figures.sumsOf("session-1", signal);
  const series: SessionSeries = await figures.seriesOf("session-1", { from: null, to: null, points: 2 }, signal);

  return JSON.stringify([sums, series]);
}

function saveEverything(service: SessionService): void {
  // The branch is read first, so the session gets its first calls from the copies.
  service.save(
    aSection({
      sessionId: "session-2",
      starts: [aStart({ isFromCopy: true }), aStart({ owner: BRANCH, time: new Date(8000) })],
      calls: [
        callOf(MAIN, "main-1", 1000, 3),
        callOf(MAIN, "main-4", 7000, 1),
        callOf(BRANCH, "branch-1", 8000, 7),
        callOf(BRANCH, "branch-2", 9000, 6, { webSearches: 3 }),
      ],
      progress: aProgress({ fileId: "42", path: "/made-up/session-2.jsonl" }),
    }),
  );
  // The conversation is rewound to its first prompt, so the calls of the turn that was left behind stay beside the new.
  service.save(
    aSection({
      starts: [aStart()],
      turns: [
        aTurn({ time: new Date(900) }),
        aTurn({ turnIndex: 2, ownIndex: 1, promptRowUuid: "prompt-2", time: new Date(4500) }),
      ],
      messages: [aMessage({ time: new Date(900) }), aMessage({ rowUuid: "prompt-2", time: new Date(4500) })],
      calls: [
        callOf(MAIN, "main-1", 1000, 3),
        callOf(MAIN, "main-2", 3000, 6, { webSearches: 2 }),
        callOf(MAIN, "main-3", 5000, 7, { turn: { owner: MAIN, turnIndex: 2 }, unknownUsageParts: ["usage.new"] }),
        callOf(MAIN, "main-4", 7000, 1, { turn: { owner: MAIN, turnIndex: 2 } }),
      ],
      titles: [aTitle()],
    }),
  );
  service.save(
    aSection({
      agentId: "agent-1",
      starts: [aStart({ owner: AGENT, time: new Date(1500) })],
      calls: [
        callOf(AGENT, "baker-1", 3000, 7, { speed: "fast" }),
        callOf(AGENT, "baker-2", 3000, 2, { model: "claude-unheard-of-1", webSearches: null }),
        callOf(AGENT, "baker-3", 6500, 2000),
      ],
      progress: aProgress({ fileId: "43", path: "/made-up/agent-1.jsonl" }),
    }),
  );
  const helper: FactOwner = agentOf("session-1", "agent-2");
  service.save(
    aSection({
      agentId: "agent-2",
      starts: [aStart({ owner: helper, time: new Date(400) })],
      calls: [
        callOf(helper, "helper-1", 500, 9),
        callOf(helper, "helper-2", 4000, 1, { serviceTier: "unheard-of" }),
        callOf(helper, "helper-3", 5000, 3, { processingPlace: "us" }),
        callOf(UNKNOWN, "of-nobody", 4000, 8, { unknownUsageParts: ["usage.new"] }),
      ],
      progress: aProgress({ fileId: "44", path: "/made-up/agent-2.jsonl" }),
    }),
  );
}

function callOf(
  owner: FactOwner,
  messageId: string,
  time: number,
  cacheRead: number,
  changes: Partial<ApiCall> = {},
): ApiCall {
  return aCall({
    owner,
    messageId,
    time: new Date(time),
    turn: null,
    tokens: { uncachedInput: 1, output: 2, fiveMinuteCacheWrite: 3, oneHourCacheWrite: 4, cacheRead },
    serviceTier: "standard",
    webSearches: 0,
    unknownUsageParts: [],
    ...changes,
  });
}
