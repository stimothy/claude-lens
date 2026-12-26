import { expect, test } from "vitest";

import {
  contentsOf,
  emptyStore,
  namedContentsOf,
  ownedRowsOf,
  parentOf,
  Row,
  rowsOf,
  Store,
} from "../../../sessions/history.test-helper";
import { StoredOverview, storedOverviewOf } from "../../../sessions/overview/stored-overview.test-helper";
import { savingService } from "../../../sessions/session-service.test-helper";
import { readLineByLine, readWhole, Transcript } from "../made-up-reading.test-helper";
import {
  BRANCH,
  BRANCH_ID,
  BRANCH_THAT_NAMES_THE_SESSION_BETWEEN,
  BRANCH_WITH_IDS_OF_ITS_OWN,
  INNER_AGENT_ID,
  ORIGINAL,
  ORIGINAL_ID,
  OUTER_AGENT_ID,
  SECOND_BRANCH_ID,
  SessionFolder,
} from "./made-up-branch.test-helper";

const CALLS_WITH_THEIR_SESSIONS = `
  SELECT session.claude_session_id AS session, message_id AS message
  FROM api_call JOIN agent ON agent.id = agent_id JOIN session ON session.id = session_id
  ORDER BY api_call.answered_at
`;

const COPIED_CALLS: string[] = ["message 3", "message 4", "message 5"];
const CALL_OF_THE_BRANCH = "message of the branch";

test("a session and its branch each have the calls that were made in them", (): void => {
  const store: Store = historyOf(BRANCH, ORIGINAL);

  expect(callsIn(store, ORIGINAL_ID)).toEqual([
    "message 1",
    "message 2",
    "message 3",
    "message 4",
    "message of the outer agent",
    "message of the inner agent",
    "message last of the outer agent",
    "message 5",
    "message 6",
  ]);
  expect(callsIn(store, BRANCH_ID)).toEqual([CALL_OF_THE_BRANCH]);
});

test("a branch starts with its first own row, has only its own turns and counts none of the agents of its original", (): void => {
  const store: Store = historyOf(BRANCH, ORIGINAL);

  expect(storedOverviewOf(store.database, BRANCH_ID)).toMatchObject({
    startedAt: timeAt(70),
    lastActiveAt: timeAt(75),
    agents: 0,
  });
  expect(storedOverviewOf(store.database, ORIGINAL_ID)).toMatchObject({ agents: 2 });
  expect(turnsOf(store, BRANCH_ID)).toEqual(["prompt of the branch"]);
  expect(rowsOf(store.database, "session")).toContainEqual(
    expect.objectContaining({ claude_session_id: BRANCH_ID, initial_prompt: null }),
  );
});

test("the agents of a branched session keep their parents, and the prompts handed down to them are neither messages nor their start", (): void => {
  const store: Store = historyOf(BRANCH, ORIGINAL);

  expect(parentOf(store.database, ORIGINAL_ID, OUTER_AGENT_ID)).toEqual({ parent: null });
  expect(parentOf(store.database, ORIGINAL_ID, INNER_AGENT_ID)).toEqual({ parent: OUTER_AGENT_ID });
  expect(ownedRowsOf(store.database, "message").filter(({ owner }: Row): boolean => owner !== null)).toEqual([
    expect.objectContaining({ row_uuid: "prompt of the inner agent", turn_index: 1 }),
    expect.objectContaining({ row_uuid: "prompt of the outer agent", turn_index: 1 }),
    expect.objectContaining({ row_uuid: "report of the inner agent", turn_index: 1 }),
  ]);
  expect(startsOf(store, ORIGINAL_ID)).toEqual([
    [null, timeAt(1)],
    [OUTER_AGENT_ID, timeAt(17)],
    [INNER_AGENT_ID, timeAt(32)],
  ]);
});

test("copies with IDs of their own are saved as the rows of the original like those that kept theirs, and are reported", (): void => {
  const ordinary: Store = emptyStore();
  const renewed: Store = emptyStore();

  readWhole(ordinary, [BRANCH.main, ORIGINAL.main]);
  readWhole(renewed, [BRANCH_WITH_IDS_OF_ITS_OWN, ORIGINAL.main]);

  const { message, api_call: call, tool_call: toolCall, turn }: Record<string, string[]> = namedContentsOf(ordinary);
  expect(namedContentsOf(renewed)).toMatchObject({ message, api_call: call, tool_call: toolCall, turn });
  expect(rowsOf(renewed.database, "reading_problem")).toEqual([
    expect.objectContaining({ name: "forkedFrom.messageUuid" }),
  ]);
});

test("everything that Claude Code writes around a branch and its agents is understood", (): void => {
  const store: Store = historyOf(BRANCH, ORIGINAL);

  expect(rowsOf(store.database, "reading_problem")).toEqual([]);
  expect([...ORIGINAL.smallFiles, ...BRANCH.smallFiles]).toEqual(
    Array.from({ length: 4 }, (): unknown => expect.objectContaining({ unknownParts: [] })),
  );
});

test.each<[string, (store: Store, transcripts: Transcript[]) => void]>([
  ["in one go", readWhole],
  ["with a stop after every line", readLineByLine],
])(
  "a branch that is read alone, %s, tells of its original only what the copies say for themselves",
  (_case: string, read: (store: Store, transcripts: Transcript[]) => void): void => {
    const store: Store = emptyStore();

    read(store, [BRANCH.main]);

    expect(callsIn(store, ORIGINAL_ID)).toEqual(COPIED_CALLS);
    expect(callsIn(store, BRANCH_ID)).toEqual([CALL_OF_THE_BRANCH]);
    expect(turnsOf(store, ORIGINAL_ID)).toEqual([]);
    // The first copied row, which is not the earliest.
    expect(startsOf(store, ORIGINAL_ID)).toEqual([[null, timeAt(2)]]);
    expect(contentsOf(store.database).agent?.map(({ agent_type: type }: Row): unknown => type)).toEqual([null, null]);
    expect(storedOverviewOf(store.database, ORIGINAL_ID)).toMatchObject({ customTitle: null, generatedTitle: null });
    expect(contentsOf(store.database).session?.map(({ initial_prompt: text }: Row): unknown => text)).toEqual([
      null,
      null,
    ]);
  },
);

// The known limit: such a copy takes the session between for the one that the row was made in.
const [FIRST, BETWEEN, LAST]: [Transcript, Transcript, Transcript] = [
  ORIGINAL.main,
  BRANCH.main,
  BRANCH_THAT_NAMES_THE_SESSION_BETWEEN,
];
test.each<[string, Transcript[], string[], number]>([
  ["original, branch, second branch", [FIRST, BETWEEN, LAST], [CALL_OF_THE_BRANCH], 70],
  ["branch, original, second branch", [BETWEEN, FIRST, LAST], [CALL_OF_THE_BRANCH], 70],
  ["branch, second branch, original", [BETWEEN, LAST, FIRST], [CALL_OF_THE_BRANCH], 70],
  ["original, second branch, branch", [FIRST, LAST, BETWEEN], [CALL_OF_THE_BRANCH], 2],
  ["second branch, original, branch", [LAST, FIRST, BETWEEN], [...COPIED_CALLS, CALL_OF_THE_BRANCH], 2],
  ["second branch, branch, original", [LAST, BETWEEN, FIRST], [...COPIED_CALLS, CALL_OF_THE_BRANCH], 2],
])(
  "when the copies of a second branch name the first one, the order decides what that one gets: %s",
  (_order: string, transcripts: Transcript[], calls: string[], startSecond: number): void => {
    const store: Store = emptyStore();

    readWhole(store, transcripts);

    expect(callsIn(store, BRANCH_ID)).toEqual(calls);
    expect(startsOf(store, BRANCH_ID)).toEqual([[null, timeAt(startSecond)]]);
    expect(callsIn(store, ORIGINAL_ID)).toEqual(
      ["message 1", "message 2", ...COPIED_CALLS, "message 6"].filter((call: string): boolean => !calls.includes(call)),
    );
    expect(callsIn(store, SECOND_BRANCH_ID)).toEqual(["message of the second branch"]);
  },
);

/** Reads everything of two sessions, in this order. */
function historyOf(...folders: SessionFolder[]): Store {
  const store: Store = emptyStore();
  for (const { main, agents, smallFiles } of folders) {
    savingService(store.repository).saveAgentFiles(smallFiles);
    readWhole(store, [main, ...agents]);
  }

  return store;
}

function callsIn({ database }: Store, sessionId: string): unknown[] {
  return database
    .prepare(CALLS_WITH_THEIR_SESSIONS)
    .all()
    .filter(({ session }: Row): boolean => session === sessionId)
    .map(({ message }: Row): unknown => message);
}

/** The prompts that started the turns of the main conversation of a session. */
function turnsOf(store: Store, sessionId: string): unknown[] {
  const keys: unknown[] = agentRowsOf(store, sessionId)
    .filter(({ claude_agent_id: agentId }: Row): boolean => agentId === null)
    .map(({ id }: Row): unknown => id);

  return rowsOf(store.database, "turn")
    .filter(({ agent_id: key }: Row): boolean => keys.includes(key))
    .map(({ prompt_row_uuid: uuid }: Row): unknown => uuid);
}

/** The conversations of a session with the time at which each started, the earliest first. */
function startsOf(store: Store, sessionId: string): [unknown, Date][] {
  return agentRowsOf(store, sessionId)
    .map(({ claude_agent_id: agentId, started_at: time }: Row): [unknown, Date] => [agentId, new Date(Number(time))])
    .sort(([, one]: [unknown, Date], [, other]: [unknown, Date]): number => one.getTime() - other.getTime());
}

function agentRowsOf(store: Store, sessionId: string): Row[] {
  const { sessionKey }: StoredOverview = storedOverviewOf(store.database, sessionId);

  return rowsOf(store.database, "agent").filter(({ session_id: key }: Row): boolean => key === sessionKey);
}

function timeAt(second: number): Date {
  return new Date(Date.UTC(2026, 0, 15, 10, 0, second));
}
