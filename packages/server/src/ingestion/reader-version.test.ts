import { expect, test } from "vitest";

import { FactOwner, RunningTurn, TranscriptSection } from "../sessions";
import { mainOf } from "../sessions/transcript-section.test-helper";
import {
  apiErrorRow,
  attachmentRow,
  callRow,
  compactionRow,
  compactionSummaryRow,
  costTotalRow,
  customTitleRow,
  derivedFromRow,
  FOLDER,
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
} from "../transcripts/rows/row-builders.test-helper";
import { aStep, MAIN_FILE, onlySectionFrom } from "./sections/made-up-step.test-helper";

const OWNER: FactOwner = mainOf(SESSION_ID);
const TURN: RunningTurn = { owner: OWNER, turnIndex: 1 };

// The rows are named here, so that what is expected can say from which of them a value comes.
const ROWS = {
  mainAgent: mainAgentRow(),
  attachment: at(1, attachmentRow()),
  prompt: at(2, promptRow()),
  request: { ...requestRow(), timestamp: timeAt(3).toISOString() },
  call: at(
    4,
    callRow({
      message: { content: [toolCallBlock()] },
      usage: { crust: "golden" },
      row: { attributionAgent: "baker", attributionSkill: "bakery:knead" },
    }),
  ),
  toolResult: at(5, toolResultRow()),
  queuedMessage: at(6, queuedMessageRow()),
  apiError: at(7, apiErrorRow()),
  compaction: at(8, compactionRow()),
  compactionSummary: at(9, compactionSummaryRow()),
  recap: at(10, recapRow()),
  turnEnd: at(11, turnDurationRow()),
  worktree: worktreeRow(),
  noWorktree: noWorktreeRow(),
  derivedFrom: derivedFromRow({ sessions: [{ id: "session-0", type: "claude_code_session", via: "compact" }] }),
  generatedTitle: generatedTitleRow(),
  customTitle: customTitleRow(),
  costTotal: costTotalRow({ modelUsage: { "claude-example-1": modelUsage(), "SECRET model": modelUsage() } }),
  withoutFact: { type: "mode", sessionId: SESSION_ID },
  unknown: { type: "oven-state", sessionId: SESSION_ID },
  unreadable: at(12, promptRow({ message: undefined })),
} satisfies Record<string, MadeUpRow>;

test("a transcript with every kind of row makes this section", (): void => {
  const lines: string[] = [...Object.values(ROWS).map((row: MadeUpRow): string => rowLine(row)), "no row"];

  const section: TranscriptSection = onlySectionFrom(aStep(lines), null);

  expect(section, "If the history gets something else from the same rows, raise READER_VERSION.").toEqual({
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
      },
    ],
    agentTypes: [{ owner: OWNER, agentType: "baker", position: positionOf("call") }],
    mainAgentTypes: [{ sessionId: SESSION_ID, agentType: "baker", position: 0 }],
    turns: [
      {
        owner: OWNER,
        turnIndex: 1,
        promptIndex: 1,
        promptRowUuid: "row 2",
        time: timeAt(2),
        origin: "human",
        promptSource: "typed",
        rowSource: null,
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
        rowSource: null,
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
        wasPrepared: null,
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
        webSearches: 0,
        unknownUsageParts: ["message.usage.crust"],
      },
    ],
    toolCalls: [{ toolUseId: "toolu_made_up_1", messageId: "msg_made_up_1", name: "Bash", skill: null, inputSize: 25 }],
    toolResults: [
      {
        toolUseId: "toolu_made_up_1",
        owner: OWNER,
        time: timeAt(5),
        isError: false,
        textSize: 8,
        otherParts: [],
        startedAgentId: null,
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
        isCostIncomplete: false,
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
            webSearches: 0,
            costInDollars: 1.25,
          },
        ],
      },
    ],
    progress: {
      ...aStep(lines).position,
      path: MAIN_FILE.path,
      readerVersion: 2,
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
