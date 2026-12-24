import { expect, test } from "vitest";

import { FactOwner, RequestOrigin, RowOrigin, TranscriptIdentity } from "./fact-owner";

const MAIN_FILE: TranscriptIdentity = { sessionId: "session-1", agentId: null };
const AGENT_FILE: TranscriptIdentity = { sessionId: "session-1", agentId: "agent-1" };

const CERTAIN_MAIN: RowOrigin = {
  sessionId: "session-1",
  agentId: null,
  isSidechain: false,
  isAgentInDoubt: false,
};

test.each<[string, Partial<RowOrigin>, TranscriptIdentity, string | null]>([
  ["a certain row of the main conversation", {}, MAIN_FILE, null],
  ["one in the file of an agent", {}, AGENT_FILE, null],
  ["one that was copied", { sessionId: "session-0" }, MAIN_FILE, null],
  ["one that was copied into the file of an agent", { sessionId: "session-0" }, AGENT_FILE, null],
  ["a row that names an agent", { agentId: "agent-2", isSidechain: true }, MAIN_FILE, "agent-2"],
  ["one in the file of another agent", { agentId: "agent-2", isSidechain: true }, AGENT_FILE, "agent-2"],
  [
    "one that contradicts itself",
    { agentId: "agent-2", isSidechain: false, isAgentInDoubt: true },
    MAIN_FILE,
    "agent-2",
  ],
  ["one that was copied", { sessionId: "session-0", agentId: "agent-2", isSidechain: true }, AGENT_FILE, "agent-2"],
  [
    "a row that says it is an agent's and not whose",
    { isSidechain: true, isAgentInDoubt: true },
    MAIN_FILE,
    "<unknown>",
  ],
  ["one that does not say whether it is an agent's", { isSidechain: null }, MAIN_FILE, "<unknown>"],
  ["one whose agent could not be read", { isAgentInDoubt: true }, MAIN_FILE, "<unknown>"],
  ["a row in doubt in the file of an agent", { isSidechain: true, isAgentInDoubt: true }, AGENT_FILE, "agent-1"],
  ["one that does not say it is an agent's there", { isSidechain: null }, AGENT_FILE, "agent-1"],
  ["one whose agent could not be read there", { isAgentInDoubt: true }, AGENT_FILE, "agent-1"],
  ["a row in doubt that was copied", { sessionId: "session-0", isSidechain: null }, MAIN_FILE, "<unknown>"],
  ["one copied into the file of an agent", { sessionId: "session-0", isSidechain: null }, AGENT_FILE, "<unknown>"],
])(
  "the row decides before its file whose it is: %s",
  (_case: string, changes: Partial<RowOrigin>, transcript: TranscriptIdentity, expected: string | null): void => {
    const row: RowOrigin = { ...CERTAIN_MAIN, ...changes };

    const owner: FactOwner = FactOwner.ofConversationRow(row, transcript);

    expect({ sessionId: owner.sessionId, agentId: owner.agentId }).toEqual({
      sessionId: row.sessionId,
      agentId: expected,
    });
  },
);

test.each<[string, RequestOrigin, TranscriptIdentity, string | null]>([
  ["the main conversation", { sessionId: "session-1", agentId: null }, MAIN_FILE, null],
  ["that of another session, in a copy", { sessionId: "session-0", agentId: null }, MAIN_FILE, null],
  ["an agent", { sessionId: "session-1", agentId: "agent-2" }, MAIN_FILE, "agent-2"],
  [
    "the agent that is named, not that of the file",
    { sessionId: "session-1", agentId: "agent-2" },
    AGENT_FILE,
    "agent-2",
  ],
  ["the agent of the file", { sessionId: "session-1", agentId: null }, AGENT_FILE, "agent-1"],
  ["nobody that is known", { sessionId: "session-0", agentId: null }, AGENT_FILE, "<unknown>"],
])(
  "a request was sent by %s",
  (_case: string, request: RequestOrigin, transcript: TranscriptIdentity, expected: string | null): void => {
    const owner: FactOwner = FactOwner.ofRequest(request, transcript);

    expect({ sessionId: owner.sessionId, agentId: owner.agentId }).toEqual({
      sessionId: request.sessionId,
      agentId: expected,
    });
  },
);

test.each<[string, RowOrigin, boolean]>([
  ["the main conversation", CERTAIN_MAIN, true],
  ["an agent", { ...CERTAIN_MAIN, agentId: "agent-1" }, true],
  ["a row in doubt", { ...CERTAIN_MAIN, isSidechain: null }, false],
])("it is known whose a fact is for %s: %s", (_case: string, row: RowOrigin, expected: boolean): void => {
  const owner: FactOwner = FactOwner.ofConversationRow(row, MAIN_FILE);

  expect(owner.isKnown).toBe(expected);
});

test.each<[string, Partial<RowOrigin>, boolean]>([
  ["the same conversation", {}, true],
  ["an agent of the session", { agentId: "agent-1" }, false],
  ["the main conversation of another session", { sessionId: "session-2" }, false],
])("the main conversation compared with %s", (_case: string, changes: Partial<RowOrigin>, expected: boolean): void => {
  const main: FactOwner = FactOwner.ofConversationRow(CERTAIN_MAIN, MAIN_FILE);
  const other: FactOwner = FactOwner.ofConversationRow({ ...CERTAIN_MAIN, ...changes }, MAIN_FILE);

  const isSame: boolean = main.equals(other);

  expect(isSame).toBe(expected);
});
