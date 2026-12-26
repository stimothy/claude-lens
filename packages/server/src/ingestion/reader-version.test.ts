import { expect, test } from "vitest";

import { ApiCall, FactOwner, RunningTurn, TranscriptSection, Turn } from "../sessions";
import { mainOf } from "../sessions/transcript-section.test-helper";
import { TranscriptFile } from "../transcripts";
import {
  agentPromptRow,
  apiErrorRow,
  attachmentRow,
  callRow,
  compactionRow,
  compactionSummaryRow,
  copiedInto,
  costTotalRow,
  customTitleRow,
  derivedFromRow,
  FOLDER,
  forwardedPromptRow,
  generatedTitleRow,
  MadeUpRow,
  mainAgentRow,
  modelUsage,
  noWorktreeRow,
  promptRow,
  queuedMessageRow,
  recapRow,
  requestRow,
  rowLine,
  SESSION_ID,
  toolCallBlock,
  toolResultRow,
  turnDurationRow,
  worktreeRow,
  writtenByAgent,
} from "../transcripts/rows/row-builders.test-helper";
import { AGENT_FILE, aStep, MAIN_FILE, onlySectionFrom, sectionOf } from "./sections/made-up-step.test-helper";

const WHEN_IT_FAILS = "If the history gets something else from the same rows, raise READER_VERSION.";
const OWNER: FactOwner = mainOf(SESSION_ID);
const TURN: RunningTurn = { owner: OWNER, turnIndex: 1 };

// The rows are named here, so that what is expected can say from which of them a value comes.
const ROWS = {
  mainAgent: mainAgentRow(),
  attachment: at(1, attachmentRow()),
  prompt: at(2, promptRow({ rowSource: "recorded" })),
  request: { ...requestRow(), timestamp: timeAt(3).toISOString() },
  call: at(
    4,
    callRow({
      message: { content: [toolCallBlock({ name: "Skill", input: { skill: "bakery:knead" } })] },
      usage: { crust: "golden", server_tool_use: { web_search_requests: 2, web_fetch_requests: 0 } },
      row: { attributionAgent: "baker", attributionSkill: "bakery:knead" },
    }),
  ),
  toolResult: at(
    5,
    toolResultRow({
      message: {
        role: "user",
        content: [
          {
            type: "tool_result",
            tool_use_id: "toolu_made_up_1",
            content: [{ type: "text", text: "12 rolls" }, { type: "image" }],
            is_error: true,
          },
        ],
      },
      toolUseResult: { agentId: "a1" },
    }),
  ),
  queuedMessage: at(6, queuedMessageRow()),
  apiError: at(7, apiErrorRow()),
  compaction: at(8, compactionRow({ precomputed: true })),
  compactionSummary: at(9, compactionSummaryRow()),
  recap: at(10, recapRow()),
  turnEnd: at(11, turnDurationRow()),
  worktree: worktreeRow(),
  noWorktree: noWorktreeRow(),
  derivedFrom: derivedFromRow({ sessions: [{ id: "session-0", type: "claude_code_session", via: "compact" }] }),
  generatedTitle: generatedTitleRow(),
  customTitle: customTitleRow(),
  costTotal: costTotalRow({
    hasUnknownModelCost: true,
    modelUsage: { "claude-example-1": modelUsage({ webSearchRequests: 3 }), "SECRET model": modelUsage() },
  }),
  withoutFact: { type: "mode", sessionId: SESSION_ID },
  unknown: { type: "oven-state", sessionId: SESSION_ID },
  unreadable: at(12, promptRow({ message: undefined })),
} satisfies Record<string, MadeUpRow>;
const LINES: string[] = [...Object.values(ROWS).map((row: MadeUpRow): string => rowLine(row)), "no row"];
// The first row of each kind is read many times slower than the next one, which takes over a second for all kinds on a
// busy machine. They are read here, where no test has a time limit yet.
const SECTION_OF_ALL_ROWS: TranscriptSection = onlySectionFrom(aStep(LINES), null);

test("a transcript with every kind of row makes this section", (): void => {
  expect(SECTION_OF_ALL_ROWS, WHEN_IT_FAILS).toEqual({
    sessionId: SESSION_ID,
    agentId: null,
    starts: [
      {
        owner: OWNER,
        time: timeAt(1),
        folder: FOLDER,
        branch: "main",
        version: "2.1.358",
        entrypoint: "cli",
        sessionKind: "bg",
        isFromCopy: false,
      },
    ],
    agentTypes: [{ owner: OWNER, agentType: "baker", position: positionOf("call") }],
    mainAgentTypes: [{ sessionId: SESSION_ID, agentType: "baker", position: 0 }],
    turns: [
      {
        owner: OWNER,
        turnIndex: 1,
        ownIndex: 1,
        promptIndex: 1,
        promptRowUuid: "row 2",
        time: timeAt(2),
        origin: "human",
        promptSource: "typed",
        rowSource: "recorded",
        initialText: "Bake a dozen rolls.",
      },
    ],
    messages: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(2),
        rowUuid: "row 2",
        kind: "prompt",
        origin: "human",
        promptSource: "typed",
        rowSource: "recorded",
        ownPosition: { turnIndex: 1, promptIndex: 1 },
        followsRowUuid: "row 1",
      },
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(6),
        rowUuid: "row 6",
        kind: "queuedMessage",
        origin: "peer",
        promptSource: null,
        rowSource: null,
        ownPosition: null,
        followsRowUuid: "row 5",
      },
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(9),
        rowUuid: "row 9",
        kind: "compactionSummary",
        origin: null,
        promptSource: null,
        rowSource: null,
        ownPosition: null,
        followsRowUuid: "row 8",
      },
    ],
    turnEnds: [{ owner: OWNER, turn: TURN, time: timeAt(11), rowUuid: "row 11", durationInMilliseconds: 65000 }],
    compactions: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(8),
        rowUuid: "row 8",
        trigger: "auto",
        tokensBefore: 160000,
        tokensAfter: 12000,
        droppedTokensSoFar: 148000,
        durationInMilliseconds: 45000,
        wasPrepared: true,
      },
    ],
    recaps: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(10),
        rowUuid: "row 10",
        text: "A dozen rolls are baked. Next is the bread.",
      },
    ],
    calls: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(4),
        messageId: "msg_made_up_1",
        requestId: "00000000-0000-4000-8000-000000000003",
        model: "claude-example-1",
        skill: "bakery:knead",
        stopReason: "end_turn",
        effort: "high",
        tokens: {
          uncachedInput: 1000,
          output: 300,
          fiveMinuteCacheWrite: 400,
          oneHourCacheWrite: 100,
          cacheRead: 8000,
        },
        thinkingTokens: 120,
        speed: "standard",
        processingPlace: "global",
        serviceTier: "standard",
        webSearches: 2,
        unknownUsageParts: ["message.usage.crust"],
      },
    ],
    toolCalls: [
      { toolUseId: "toolu_made_up_1", messageId: "msg_made_up_1", name: "Skill", skill: "bakery:knead", inputSize: 24 },
    ],
    toolResults: [
      {
        toolUseId: "toolu_made_up_1",
        owner: OWNER,
        time: timeAt(5),
        isError: true,
        textSize: 8,
        otherParts: [{ kind: "image", count: 1 }],
        startedAgentId: "a1",
      },
    ],
    requests: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(3),
        requestId: "00000000-0000-4000-8000-000000000003",
        model: "claude-example-1",
        source: "repl_main_thread",
      },
    ],
    apiErrors: [
      {
        owner: OWNER,
        turn: TURN,
        time: timeAt(7),
        rowUuid: "row 7",
        requestId: "00000000-0000-4000-8000-000000000003",
        errorCode: "overloaded",
      },
    ],
    worktrees: [
      {
        sessionId: SESSION_ID,
        path: `${FOLDER}/.claude/worktrees/new-oven`,
        name: "new-oven",
        branch: "feat/new-oven",
        folderBeforeEntering: FOLDER,
      },
    ],
    titles: [
      {
        sessionId: SESSION_ID,
        source: "generated",
        title: "Bake a dozen rolls",
        position: positionOf("generatedTitle"),
      },
      { sessionId: SESSION_ID, source: "custom", title: "Rolls for Monday", position: positionOf("customTitle") },
    ],
    origins: [
      {
        sessionId: SESSION_ID,
        originSessionId: "session-0",
        type: "claude_code_session",
        via: "compact",
        position: positionOf("derivedFrom"),
      },
    ],
    costTotals: [
      {
        sessionId: SESSION_ID,
        countedSince: new Date("2026-01-15T10:00:00.000Z"),
        costInDollars: 1.25,
        isCostIncomplete: true,
        models: [
          {
            model: "claude-example-1",
            tokens: {
              uncachedInput: 1000,
              output: 300,
              fiveMinuteCacheWrite: 400,
              oneHourCacheWrite: 100,
              cacheRead: 8000,
            },
            thinkingTokens: 120,
            webSearches: 3,
            costInDollars: 1.25,
          },
        ],
      },
    ],
    progress: {
      ...aStep(LINES).position,
      path: MAIN_FILE.path,
      readerVersion: 4,
      runningTurn: TURN,
      readRows: 22,
      problems: [
        { kind: "unknownPart", name: "message.usage.crust", rowCount: 1 },
        { kind: "unknownPart", name: "modelUsage.<withheld>", rowCount: 1 },
        { kind: "unknownRow", name: "oven-state", rowCount: 1 },
        { kind: "unreadableRow", name: "user", rowCount: 1 },
        { kind: "unreadableRow", name: null, rowCount: 1 },
      ],
    },
  });
});

test("the copies in the transcript of a branched session make these facts of the original", (): void => {
  const copies: MadeUpRow[] = [at(1, promptRow()), at(2, callRow())].map((row: MadeUpRow): MadeUpRow =>
    copiedInto("branch", row),
  );
  const file: TranscriptFile = { ...MAIN_FILE, sessionId: "branch" };

  const { starts, turns, messages, calls }: TranscriptSection = sectionOf(copies, file);

  expect({ starts, turns, messages, calls }, WHEN_IT_FAILS).toMatchObject({
    starts: [{ owner: OWNER, time: timeAt(1), isFromCopy: true }],
    turns: [],
    messages: [{ owner: OWNER, rowUuid: "row 1", turn: null, followsRowUuid: "row 0" }],
    calls: [{ owner: OWNER, turn: null }],
  });
});

test("a conversation that was rewound has these turns", (): void => {
  const rows: MadeUpRow[] = [
    promptRow({ uuid: "prompt 1", parentUuid: null }),
    promptRow({ uuid: "prompt 2", parentUuid: "prompt 1", turnPosition: { turnIndex: 2, promptIndex: 2 } }),
    promptRow({ uuid: "second prompt of turn 2", turnPosition: { turnIndex: 2, promptIndex: 2 } }),
    promptRow({ uuid: "prompt after a rewind", parentUuid: null }),
    callRow(),
  ];

  const { turns, calls }: TranscriptSection = sectionOf(rows);

  expect(
    turns.map(({ turnIndex, promptRowUuid }: Turn): [number, string] => [turnIndex, promptRowUuid]),
    WHEN_IT_FAILS,
  ).toEqual([
    [1, "prompt 1"],
    [2, "prompt 2"],
    [3, "prompt after a rewind"],
  ]);
  expect(calls, WHEN_IT_FAILS).toMatchObject([{ turn: { turnIndex: 3 } }]);
});

test("the transcript of an agent has these turns", (): void => {
  const rows: MadeUpRow[] = [
    forwardedPromptRow(),
    agentPromptRow({ uuid: "first prompt" }),
    writtenByAgent(callRow({ message: { id: "call 1" } })),
    agentPromptRow({ uuid: "prompt of the user", origin: { kind: "human" } }),
    writtenByAgent(callRow({ message: { id: "call 2" } })),
    agentPromptRow({ uuid: "prompt of the parent", origin: { kind: "coordinator" } }),
    writtenByAgent(callRow({ message: { id: "call 3" } })),
  ];

  const { turns, calls }: TranscriptSection = sectionOf(rows, AGENT_FILE);

  expect(
    turns.map(({ turnIndex, promptRowUuid }: Turn): [number, string] => [turnIndex, promptRowUuid]),
    WHEN_IT_FAILS,
  ).toEqual([
    [1, "first prompt"],
    [2, "prompt of the parent"],
  ]);
  expect(
    calls.map(({ messageId, turn }: ApiCall): [string, number | undefined] => [messageId, turn?.turnIndex]),
    WHEN_IT_FAILS,
  ).toEqual([
    ["call 1", 1],
    ["call 2", 1],
    ["call 3", 2],
  ]);
});

function at(second: number, row: MadeUpRow): MadeUpRow {
  return {
    ...row,
    uuid: `row ${second}`,
    parentUuid: `row ${second - 1}`,
    timestamp: timeAt(second).toISOString(),
  };
}

function timeAt(second: number): Date {
  return new Date(Date.UTC(2026, 0, 15, 10, 0, second));
}

function positionOf(row: keyof typeof ROWS): number {
  const names: string[] = Object.keys(ROWS);
  const before: MadeUpRow[] = Object.values(ROWS).slice(0, names.indexOf(row));

  return aStep(before.map(rowLine)).position.offset;
}
