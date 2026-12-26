import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { HistoryUnavailableError } from "../history-unavailable-error";
import { emptyStore, Store } from "../history.test-helper";
import { ReadingProblem } from "../reading-progress";
import { AgentStart } from "../session/agent-start";
import { SessionOrigin, SessionTitle } from "../session/session-facts";
import { TranscriptSection } from "../transcript-section";
import {
  aCall,
  AGENT,
  agentOf,
  anAgentFile,
  anOrigin,
  aProgress,
  aRequest,
  aSection,
  aStart,
  aTitle,
  aWorktree,
  mainOf,
  unknownOf,
} from "../transcript-section.test-helper";
import { DatabaseOverviewRepository } from "./database-overview-repository";
import { ListPosition } from "./list-position";
import { OriginalFacts, SessionExtent, SessionFacts } from "./overview-repository";
import { FIND_LAST_MAIN_CALL, FIND_ORIGINAL } from "./overview-statements";

test("a session comes back with its titles, its folders and its times", (): void => {
  const store: Store = emptyStore();
  store.repository.save(
    aSection({
      starts: [
        aStart({ time: new Date(2000), folder: "/made-up/bakery" }),
        aStart({ owner: agentOf("session-1", "agent-1"), time: new Date(1000), folder: "/made-up/oven" }),
      ],
      calls: [aCall({ turn: null, owner: agentOf("session-1", "agent-1"), time: new Date(5000) })],
      titles: [aTitle({ title: "Cakes" }), aTitle({ source: "generated", title: "Baking a cake" })],
      worktrees: [
        aWorktree({ path: "/z", folderBeforeEntering: "/made-up/first" }),
        aWorktree({ path: "/a", folderBeforeEntering: "/made-up/second" }),
      ],
    }),
  );

  const session: SessionFacts | null = new DatabaseOverviewRepository(store.database).find("session-1");

  expect(session).toEqual({
    sessionKey: 1,
    sessionId: "session-1",
    customTitle: "Cakes",
    generatedTitle: "Baking a cake",
    folderBeforeWorktree: "/made-up/first",
    startFolder: "/made-up/bakery",
    startedAt: new Date(1000),
    lastActiveAt: new Date(5000),
  });
});

test("a session of which only the small file of an agent was read has nothing but its ID", (): void => {
  const store: Store = emptyStore();
  store.repository.saveAgentFiles([anAgentFile()]);

  const session: SessionFacts | null = new DatabaseOverviewRepository(store.database).find("session-1");

  expect(session).toEqual({
    sessionKey: 1,
    sessionId: "session-1",
    customTitle: null,
    generatedTitle: null,
    folderBeforeWorktree: null,
    startFolder: null,
    startedAt: null,
    lastActiveAt: null,
  });
});

test("a session that has only started was last active then", (): void => {
  const store: Store = emptyStore();
  store.repository.save(aSection({ starts: [aStart({ time: new Date(1000) })] }));

  expect(new DatabaseOverviewRepository(store.database).find("session-1")?.lastActiveAt).toEqual(new Date(1000));
});

test.each<[string, Partial<TranscriptSection>, number]>([
  ["a request", { requests: [aRequest({ turn: null, time: new Date(3000) })] }, 3000],
  ["a call of the unknown agent", { calls: [aCall({ turn: null, owner: unknownOf("session-1") })] }, 4000],
])(
  "a session of which only %s was read has done something, and its start is not known",
  (_case: string, changes: Partial<TranscriptSection>, lastActiveAt: number): void => {
    const store: Store = emptyStore();
    store.repository.save(aSection(changes));

    const session: SessionFacts | null = new DatabaseOverviewRepository(store.database).find("session-1");

    expect(session).toMatchObject({ startedAt: null, lastActiveAt: new Date(lastActiveAt) });
  },
);

test("a session that the history does not have is not found", (): void => {
  expect(new DatabaseOverviewRepository(emptyStore().database).find("session-1")).toBeNull();
});

test("the list runs from the latest activity of any agent to the earliest and ends with the sessions without a time", (): void => {
  const repository: DatabaseOverviewRepository = listOfSessions();

  expect(idsAfter(repository, null)).toEqual([
    "just-started",
    "agent-is-latest",
    "same-2",
    "same-1",
    "old",
    "no-time-2",
    "no-time-1",
  ]);
});

test.each([1, 2, 3, 6, 7, 8])("pages of %i show every session once and in order", (limit: number): void => {
  const repository: DatabaseOverviewRepository = listOfSessions();
  const ids: string[] = [];

  let page: SessionFacts[] = repository.listAfter(null, limit);
  while (page.length > 0) {
    ids.push(...page.map(({ sessionId }: SessionFacts): string => sessionId));
    const last: SessionFacts | undefined = page.at(-1);
    page = repository.listAfter(
      { time: last?.lastActiveAt?.getTime() ?? null, sessionKey: last?.sessionKey ?? 0 },
      limit,
    );
  }

  expect(ids).toEqual(idsAfter(repository, null));
});

test("a session that becomes active while the list is read leaves no gap and shows no other one twice", (): void => {
  const store: Store = emptyStore();
  const repository: DatabaseOverviewRepository = listOfSessions(store);
  const before: ListPosition = { time: 3000, sessionKey: 1_000 };

  start(store, "old", 9000);

  expect(idsAfter(repository, before)).toEqual(["same-2", "same-1", "no-time-2", "no-time-1"]);
});

test("the agents of a session are counted without its main conversation and without the unknown one", (): void => {
  const store: Store = emptyStore();
  store.repository.save(
    aSection({
      starts: [
        aStart(),
        aStart({ owner: agentOf("session-1", "agent-1") }),
        aStart({ owner: agentOf("session-1", "agent-2") }),
        aStart({ owner: unknownOf("session-1") }),
        aStart({ owner: agentOf("session-2", "agent-3") }),
      ],
    }),
  );

  expect(extentOf(store.database).agents).toBe(2);
});

test.each<[string, Partial<TranscriptSection>, number]>([
  ["nothing but its small file", {}, 0],
  ["a row that says how it started", { starts: [aStart({ owner: AGENT })] }, 1],
  ["a request alone", { requests: [aRequest({ turn: null, owner: AGENT })] }, 1],
])(
  "an agent of which %s was read is counted only for its rows",
  (_case: string, rows: Partial<TranscriptSection>, agents: number): void => {
    const store: Store = emptyStore();
    store.repository.saveAgentFiles([anAgentFile()]);
    store.repository.save(aSection({ agentId: "agent-1", ...rows }));

    expect(extentOf(store.database).agents).toBe(agents);
  },
);

test("the last call of the main conversation is found, and that of an agent is not", (): void => {
  const store: Store = emptyStore();
  store.repository.save(
    aSection({
      calls: [
        aCall({ turn: null, messageId: "a", model: "first", time: new Date(1000) }),
        aCall({ turn: null, messageId: "b", model: "last-but-one", time: new Date(2000) }),
        aCall({ turn: null, messageId: "c", model: "last", time: new Date(2000) }),
        aCall({
          turn: null,
          messageId: "d",
          model: "of-agent",
          owner: agentOf("session-1", "agent-1"),
          time: new Date(3000),
        }),
        aCall({ turn: null, messageId: "e", model: "of-unknown", owner: unknownOf("session-1"), time: new Date(3000) }),
      ],
    }),
  );

  expect(extentOf(store.database).lastMainCall?.model).toBe("last");
});

test("a session whose main conversation made no call has no last one", (): void => {
  const store: Store = emptyStore();
  store.repository.save(aSection({ calls: [aCall({ turn: null, owner: agentOf("session-1", "agent-1") })] }));

  expect(extentOf(store.database)).toMatchObject({ lastMainCall: null, rowsNotUnderstood: 0 });
});

test("the rows that were not understood are added up over the files of a session, and rows with an unknown part are not among them", (): void => {
  const store: Store = emptyStore();
  const problems: ReadingProblem[] = [
    { kind: "unknownRow", name: "new-row", rowCount: 2 },
    { kind: "unreadableRow", name: null, rowCount: 3 },
    { kind: "unknownPart", name: "new-part", rowCount: 50 },
  ];
  store.repository.save(aSection({ progress: aProgress({ problems }) }));
  store.repository.save(
    aSection({ agentId: "agent-1", progress: aProgress({ fileId: "42", path: "/made-up/agent-1.jsonl", problems }) }),
  );
  store.repository.save(
    aSection({ sessionId: "session-2", progress: aProgress({ fileId: "43", path: "/made-up/2.jsonl", problems }) }),
  );

  expect(extentOf(store.database).rowsNotUnderstood).toBe(10);
});

test("the original of a branch comes back with its titles", (): void => {
  const store: Store = emptyStore();
  store.repository.save(aSection({ origins: [aBranchOf("session-0")] }));
  saveOriginal(store, { titles: ["custom", "generated"] });

  const { original }: SessionExtent = extentOf(store.database);

  expect(original).toEqual({
    sessionId: "session-0",
    isInHistory: true,
    customTitle: "custom title",
    generatedTitle: "generated title",
  });
});

test("an original that the history does not have comes back with its ID alone", (): void => {
  const store: Store = emptyStore();
  store.repository.save(aSection({ origins: [aBranchOf("session-0")] }));

  const { original }: SessionExtent = extentOf(store.database);

  expect(original).toEqual({ sessionId: "session-0", isInHistory: false, customTitle: null, generatedTitle: null });
});

test.each<[string, SessionOrigin[], string | null]>([
  ["no origin", [], null],
  ["itself as its origin", [anOrigin({ originSessionId: "session-1", via: "compact" })], null],
  ["itself as its origin, in the words of a branch", [aBranchOf("session-1")], null],
  ["an origin of an unknown kind", [anOrigin({ via: "something-new" })], null],
  ["an origin of no kind", [anOrigin({ via: null })], null],
  ["an origin by the other word for a branch", [anOrigin({ via: "fork" })], "session-0"],
  [
    "an origin and then itself",
    [aBranchOf("session-0", 8), anOrigin({ originSessionId: "session-1", position: 9 })],
    "session-0",
  ],
  ["two origins, the later one first", [aBranchOf("later", 9), aBranchOf("a-earlier", 8)], "later"],
  ["two origins in one row", [aBranchOf("b", 8), aBranchOf("a", 8)], "a"],
])(
  "a session that names %s has the right original",
  (_case: string, origins: SessionOrigin[], sessionId: string | null): void => {
    const store: Store = emptyStore();
    store.repository.save(aSection({ origins }));
    store.repository.save(
      aSection({
        sessionId: "session-2",
        origins: [{ ...aBranchOf("of-another-session"), sessionId: "session-2" }],
        progress: aProgress({ fileId: "2", path: "/made-up/2.jsonl" }),
      }),
    );

    const original: OriginalFacts | null = extentOf(store.database).original;

    expect(original?.sessionId ?? null).toBe(sessionId);
  },
);

test("a history that cannot be reached is told as such", (): void => {
  const { database }: Store = emptyStore();
  const repository = new DatabaseOverviewRepository(database);
  database.exec("DROP TABLE session_title; DROP TABLE reading_problem; DROP TABLE recap");
  database.exec("PRAGMA foreign_keys = OFF; DROP TABLE agent; DROP TABLE session");

  expect((): unknown => repository.listAfter(null, 1)).toThrow(HistoryUnavailableError);
  expect((): unknown => repository.find("session-1")).toThrow(HistoryUnavailableError);
  expect((): unknown => repository.extentOf(1)).toThrow(HistoryUnavailableError);
});

test("the last call of a conversation is found without a scan and without a sort", (): void => {
  const plan: string = planOf(FIND_LAST_MAIN_CALL);

  expect(plan).toContain("api_call_by_agent_and_time");
  expect(plan).not.toMatch(/SCAN|TEMP B-TREE/);
});

test("the original of a branch is found by its keys, without a scan and without a look at an agent or a call", (): void => {
  const plan: string = planOf(FIND_ORIGINAL);

  expect(plan).toContain("SEARCH");
  expect(plan).not.toMatch(/SCAN|agent|call/);
});

/** Seven sessions, saved in another order than they stand in the list. */
function listOfSessions(store: Store = emptyStore()): DatabaseOverviewRepository {
  store.repository.saveAgentFiles([anAgentFile({ sessionId: "no-time-1" })]);
  start(store, "old", 1000);
  start(store, "just-started", 5000);
  start(store, "same-1", 3000);
  start(store, "agent-is-latest", 500);
  store.repository.save(
    aSection({
      sessionId: "agent-is-latest",
      calls: [aCall({ turn: null, owner: agentOf("agent-is-latest", "agent-1"), time: new Date(4000) })],
      progress: aProgress({ fileId: "agent", path: "/made-up/agent.jsonl" }),
    }),
  );
  start(store, "same-2", 3000);
  store.repository.saveAgentFiles([anAgentFile({ sessionId: "no-time-2" })]);

  return new DatabaseOverviewRepository(store.database);
}

/** Saves a call, which is an activity, of a session's main conversation, and its start. */
function start({ repository }: Store, sessionId: string, time: number): void {
  const itself: Pick<AgentStart, "owner" | "time"> = { owner: mainOf(sessionId), time: new Date(time) };
  repository.save(
    aSection({
      sessionId,
      starts: [aStart(itself)],
      calls: sessionId === "just-started" ? [] : [aCall({ ...itself, turn: null, messageId: `${sessionId}-${time}` })],
      progress: aProgress({ fileId: sessionId, path: `/made-up/${sessionId}.jsonl` }),
    }),
  );
}

function idsAfter(repository: DatabaseOverviewRepository, position: ListPosition | null): string[] {
  return repository.listAfter(position, 100).map(({ sessionId }: SessionFacts): string => sessionId);
}

/** Says that `session-1` was branched from another session. */
function aBranchOf(originSessionId: string, position: number = 8): SessionOrigin {
  return anOrigin({ originSessionId, via: "branch", position });
}

/** Saves `session-0` with the given titles. */
function saveOriginal({ repository }: Store, { titles }: { titles: SessionTitle["source"][] }): void {
  repository.save(
    aSection({
      sessionId: "session-0",
      titles: titles.map((source: SessionTitle["source"]): SessionTitle =>
        aTitle({ sessionId: "session-0", source, title: `${source} title` }),
      ),
      progress: aProgress({ fileId: "0", path: "/made-up/0.jsonl" }),
    }),
  );
}

/** How SQLite would run a query, one step on each line. */
function planOf(query: string): string {
  return emptyStore()
    .database.prepare(`EXPLAIN QUERY PLAN ${query}`)
    .all({})
    .map(({ detail }: Record<string, unknown>): string => String(detail))
    .join("\n");
}

/** The session that was saved first has the key 1. */
function extentOf(database: DatabaseSync): SessionExtent {
  return new DatabaseOverviewRepository(database).extentOf(1);
}
