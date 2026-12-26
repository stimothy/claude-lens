import { expect, test } from "vitest";

import { AgentStart, FactOwner, Message, ReadingProblem, TranscriptSection } from "../../sessions";
import { agentOf, mainOf, unknownOf } from "../../sessions/transcript-section.test-helper";
import { TranscriptFile } from "../../transcripts";
import {
  AGENT_ID,
  AGENT_TYPE,
  agentPromptRow,
  apiErrorRow,
  attachmentRow,
  callRow,
  copiedInto,
  costTotalRow,
  derivedFromRow,
  forwardedPromptRow,
  generatedTitleRow,
  MadeUpRow,
  mainAgentRow,
  promptRow,
  requestRow,
  rowLine,
  SESSION_ID,
  toolCallBlock,
  toolResultRow,
  worktreeRow,
  writtenByAgent,
} from "../../transcripts/rows/row-builders.test-helper";
import { AGENT_FILE, aStep, MAIN_FILE, sectionOf } from "./made-up-step.test-helper";

const MAIN: FactOwner = mainOf(SESSION_ID);
const AGENT: FactOwner = agentOf(SESSION_ID, AGENT_ID);
const UNKNOWN: FactOwner = unknownOf(SESSION_ID);

test("the turns of an agent are counted, and its rows belong to the turn that is running", (): void => {
  const section: TranscriptSection = sectionOf(
    [
      agentPromptRow({ uuid: "prompt 1" }),
      writtenByAgent(callRow({ message: { content: [toolCallBlock()] } })),
      writtenByAgent(toolResultRow()),
      agentPromptRow({ uuid: "prompt 2", origin: { kind: "coordinator" } }),
      requestRow(),
    ],
    AGENT_FILE,
  );

  expect(section).toMatchObject({
    sessionId: SESSION_ID,
    agentId: AGENT_ID,
    starts: [{ owner: AGENT }],
    agentTypes: [{ owner: AGENT, agentType: AGENT_TYPE }],
    turns: [
      { owner: AGENT, turnIndex: 1, promptIndex: null, promptRowUuid: "prompt 1", initialText: null },
      { owner: AGENT, turnIndex: 2, promptIndex: null, promptRowUuid: "prompt 2", initialText: null },
    ],
    messages: [
      { owner: AGENT, turn: { turnIndex: 1 }, ownPosition: null },
      { owner: AGENT, turn: { turnIndex: 2 }, ownPosition: null },
    ],
    calls: [{ owner: AGENT, turn: { owner: AGENT, turnIndex: 1 } }],
    toolResults: [{ owner: AGENT }],
    requests: [{ owner: AGENT, turn: { owner: AGENT, turnIndex: 2 } }],
    progress: { runningTurn: { owner: AGENT, turnIndex: 2 } },
  });
});

test("a prompt of the main conversation in the transcript of an agent is kept as a message and starts no turn", (): void => {
  const section: TranscriptSection = sectionOf([agentPromptRow(), promptRow(), writtenByAgent(callRow())], AGENT_FILE);

  expect(section.turns).toMatchObject([{ owner: AGENT }]);
  expect(section.messages).toMatchObject([{ owner: AGENT }, { owner: MAIN, ownPosition: { turnIndex: 1 } }]);
  expect(section.calls).toMatchObject([{ turn: { owner: AGENT, turnIndex: 1 } }]);
});

test("before the first prompt nothing has a turn", (): void => {
  const section: TranscriptSection = sectionOf([callRow(), requestRow()]);

  expect(section.calls).toMatchObject([{ owner: MAIN, turn: null }]);
  expect(section.requests).toMatchObject([{ owner: MAIN, turn: null }]);
  expect(section.turns).toEqual([]);
  expect(section.agentTypes).toEqual([]);
  expect(section.toolCalls).toEqual([]);
});

test("the turn after a rewind is counted on, and its prompt keeps the number of Claude Code and the row that it follows", (): void => {
  const section: TranscriptSection = sectionOf([
    promptRow({ uuid: "prompt 1", parentUuid: "start" }),
    promptRow({ uuid: "prompt 2", parentUuid: "prompt 1" }),
    promptRow({ uuid: "note", turnPosition: undefined }),
    promptRow({ uuid: "prompt after the rewind", parentUuid: "start" }),
  ]);

  expect(section.turns).toMatchObject([
    { turnIndex: 1, ownIndex: 1, promptRowUuid: "prompt 1" },
    { turnIndex: 2, ownIndex: 1, promptRowUuid: "prompt after the rewind" },
  ]);
  expect(section.messages.map(({ turn }: Message): number | undefined => turn?.turnIndex)).toEqual([1, 1, 1, 2]);
  expect(section.messages.at(-1)).toMatchObject({ ownPosition: { turnIndex: 1 }, followsRowUuid: "start" });
});

test.each<[string, MadeUpRow, TranscriptFile, FactOwner]>([
  ["an agent that cannot be read", { agentId: 7 }, MAIN_FILE, UNKNOWN],
  ["an agent that is missing", { isSidechain: true }, MAIN_FILE, UNKNOWN],
  ["an agent that is missing, in the transcript of an agent", { isSidechain: true }, AGENT_FILE, AGENT],
  ["an agent, in the transcript of the main conversation", { isSidechain: true, agentId: AGENT_ID }, MAIN_FILE, AGENT],
  ["another session", { sessionId: "session-2" }, MAIN_FILE, mainOf("session-2")],
])(
  "the owner of a row is found when it names %s",
  (_case: string, changes: MadeUpRow, file: TranscriptFile, owner: FactOwner): void => {
    const section: TranscriptSection = sectionOf([callRow({ row: changes }), apiErrorRow(changes)], file);

    expect(section.calls[0]?.owner).toEqual(owner);
    expect(section.apiErrors[0]?.owner).toEqual(owner);
  },
);

test("a copied row belongs to its original and gives nothing that is known by its place in the file", (): void => {
  const ofTheBranch: MadeUpRow = { sessionId: "branch", turnPosition: { turnIndex: 5, promptIndex: 5 } };
  const copies: MadeUpRow[] = [
    promptRow({ uuid: "copied prompt" }),
    callRow({ row: { attributionAgent: AGENT_TYPE }, message: { content: [toolCallBlock()] } }),
    toolResultRow(),
  ].map((row: MadeUpRow): MadeUpRow => copiedInto("branch", row));

  const section: TranscriptSection = sectionOf([promptRow({ uuid: "own prompt", ...ofTheBranch }), ...copies], {
    ...MAIN_FILE,
    sessionId: "branch",
  });

  expect(section).toMatchObject({
    starts: [
      { owner: mainOf("branch"), isFromCopy: false },
      { owner: MAIN, isFromCopy: true },
    ],
    agentTypes: [],
    turns: [{ owner: mainOf("branch"), promptRowUuid: "own prompt" }],
    messages: [{ owner: mainOf("branch") }, { owner: MAIN, turn: null, rowUuid: "copied prompt" }],
    calls: [{ owner: MAIN, turn: null }],
    toolCalls: [{ toolUseId: "toolu_made_up_1" }],
    toolResults: [{ owner: MAIN }],
    progress: { runningTurn: { owner: mainOf("branch"), turnIndex: 5 } },
  });
});

test("the prompts that are handed down to an agent are no messages, no turns and not its start", (): void => {
  const section: TranscriptSection = sectionOf(
    [forwardedPromptRow(), agentPromptRow({ timestamp: "2026-01-15T10:01:00.000Z" })],
    AGENT_FILE,
  );

  expect(section).toMatchObject({
    starts: [{ owner: AGENT, time: new Date("2026-01-15T10:01:00.000Z") }],
    turns: [{ owner: AGENT, turnIndex: 1 }],
    messages: [{ kind: "prompt" }],
    progress: { readRows: 2, problems: [] },
  });
});

test("a prompt in doubt is kept as a message, and neither it nor what follows gets a turn", (): void => {
  const section: TranscriptSection = sectionOf([
    promptRow(),
    promptRow({ agentId: 7, turnPosition: { turnIndex: 2, promptIndex: 2 } }),
    callRow(),
  ]);

  expect(section.turns).toMatchObject([{ turnIndex: 1 }]);
  expect(section.messages).toMatchObject([{ owner: MAIN }, { owner: UNKNOWN }]);
  expect(section.calls).toMatchObject([{ owner: MAIN, turn: { owner: UNKNOWN } }]);
  expect(section.starts).toMatchObject([{ owner: MAIN }]);
});

test("a row without a fact still tells how a conversation started", (): void => {
  const section: TranscriptSection = sectionOf([attachmentRow({ cwd: "/made-up/oven" })]);

  expect(section.starts.map(({ folder }: AgentStart): string => folder)).toEqual(["/made-up/oven"]);
});

test("each session that a session derives from is an origin of its own", (): void => {
  const sessions: MadeUpRow[] = [{ id: "session-0" }, { id: SESSION_ID, type: "claude_code_session", via: "compact" }];

  const section: TranscriptSection = sectionOf([derivedFromRow({ sessions })]);

  expect(section.origins).toEqual([
    { sessionId: SESSION_ID, originSessionId: "session-0", type: null, via: null, position: 0 },
    { sessionId: SESSION_ID, originSessionId: SESSION_ID, type: "claude_code_session", via: "compact", position: 0 },
  ]);
});

test("a fact about a session as a whole belongs to the session that its row names", (): void => {
  const firstRow: MadeUpRow = { type: "mode" };
  const sessionId = "session-2";

  const section: TranscriptSection = sectionOf([
    firstRow,
    mainAgentRow({ sessionId }),
    generatedTitleRow({ sessionId }),
    derivedFromRow({ sessionId }),
    { ...worktreeRow(), sessionId },
    costTotalRow({ sessionId }),
  ]);

  expect(section).toMatchObject({
    mainAgentTypes: [{ sessionId, position: aStep([rowLine(firstRow)]).position.offset }],
    titles: [{ sessionId }],
    origins: [{ sessionId }],
    worktrees: [{ sessionId }],
    costTotals: [{ sessionId }],
  });
});

test("every tool that a call asks for and every result that a row holds is kept", (): void => {
  const toolCalls: MadeUpRow[] = [toolCallBlock({ id: "tool 1" }), toolCallBlock({ id: "tool 2" })];
  const results: MadeUpRow[] = [
    { type: "tool_result", tool_use_id: "tool 1", content: "12 rolls" },
    { type: "tool_result", tool_use_id: "tool 2", content: "3 loaves" },
  ];

  const section: TranscriptSection = sectionOf([
    callRow({ message: { content: toolCalls } }),
    toolResultRow({ message: { role: "user", content: results } }),
  ]);

  expect(section.toolCalls).toMatchObject([{ toolUseId: "tool 1" }, { toolUseId: "tool 2" }]);
  expect(section.toolResults).toMatchObject([{ toolUseId: "tool 1" }, { toolUseId: "tool 2" }]);
});

test("a row without a fact counts for the problems when a part of it is missing", (): void => {
  const section: TranscriptSection = sectionOf([attachmentRow({ gitBranch: 7 })]);

  expect(section.progress.problems.map(({ name }: ReadingProblem): string | null => name)).toEqual(["gitBranch"]);
});
