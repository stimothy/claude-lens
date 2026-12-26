import { AgentFile } from "../../../sessions";
import { readAgentFile, TranscriptFile } from "../../../transcripts";
import { agentFileContent } from "../../../transcripts/agents/agent-file.test-helper";
import {
  AGENT_ID,
  agentPromptRow,
  apiErrorRow,
  attachmentRow,
  callRow,
  CallRowChanges,
  compactionRow,
  compactionSummaryRow,
  copiedInto,
  costTotalRow,
  customTitleRow,
  derivedFromRow,
  FOLDER,
  forwardedPromptRow,
  generatedTitleRow,
  localCommandRow,
  MadeUpRow,
  promptRow,
  queuedMessageRow,
  recapRow,
  requestRow,
  SESSION_ID,
  toolCallBlock,
  toolResultRow,
  turnDurationRow,
  writtenByAgent,
} from "../../../transcripts/rows/row-builders.test-helper";
import { linesOf, Transcript } from "../made-up-reading.test-helper";

/** The session that was branched. */
export const ORIGINAL_ID: string = SESSION_ID;

/** The session that Claude Code made of it. */
export const BRANCH_ID = "00000000-0000-4000-8000-000000000101";

/** The agent that the original started. */
export const OUTER_AGENT_ID: string = AGENT_ID;

/** The agent that {@link OUTER_AGENT_ID} started. */
export const INNER_AGENT_ID = "a0000000000000002";

/** The session that Claude Code made of {@link BRANCH_ID}. */
export const SECOND_BRANCH_ID = "00000000-0000-4000-8000-000000000102";

const NO_ROW = "00000000-0000-0000-0000-000000000000";
const TOOL_THAT_STARTED_OUTER = "tool that started the outer agent";
const TOOL_THAT_STARTED_INNER = "tool that started the inner agent";

// The row that stands first is not the earliest one, as in real transcripts, whose times do not only grow.
const START: MadeUpRow[] = [
  at(2, "date", null, attachmentRow()),
  at(1, "skills", "date", attachmentRow({ attachment: { type: "skill_listing" }, cwd: `${FOLDER}/oven` })),
];

const REWOUND_TURNS: MadeUpRow[] = [
  at(3, "prompt 1", "skills", aPrompt(1)),
  aRequest("1", 4),
  at(5, "call 1", "prompt 1", aCall("1", { message: { content: [toolCallBlock({ id: "tool 1" })] } })),
  at(6, "result 1", "call 1", aResult("tool 1")),
  at(7, "end 1", "result 1", turnDurationRow()),
  at(8, "prompt 2", "end 1", aPrompt(2)),
  aRequest("2", 9),
  // The main conversation ran as another type of agent before the rewind than after it.
  at(10, "call 2", "prompt 2", aCall("2", { row: { attributionAgent: "miller" } })),
  at(11, "end 2", "call 2", turnDurationRow()),
];

// What follows the rewind. The first prompt follows the same row as the rewound one and has its number again.
const TURNS_AFTER_THE_REWIND: MadeUpRow[] = [
  at(12, "prompt 3", "skills", aPrompt(1)),
  { type: "last-prompt", sessionId: ORIGINAL_ID, explicit: true, leafUuid: NO_ROW },
  at(13, "environment", "prompt 3", attachmentRow({ attachment: { type: "environment" } })),
  aRequest("3", 14),
  at(15, "call 3", "environment", aCall("3", { row: { attributionAgent: "baker" } })),
  at(
    16,
    "call 3, next block",
    "call 3",
    aCall("3", {
      row: { apiBlockIndex: 1, attributionAgent: "baker" },
      message: { content: [toolCallBlock({ id: TOOL_THAT_STARTED_OUTER, name: "Agent" })] },
    }),
  ),
  at(17, "result 3", "call 3, next block", aResult(TOOL_THAT_STARTED_OUTER, OUTER_AGENT_ID)),
  at(18, "end 3", "result 3", turnDurationRow()),
  generatedTitleRow({ aiTitle: "Rolls" }),
  at(19, "prompt 4", "end 3", aPrompt(2)),
  aRequest("4", 20),
  at(21, "error", "prompt 4", apiErrorRow()),
  at(22, "queued", "error", queuedMessageRow()),
  at(23, "call 4", "queued", aCall("4", { message: { content: [toolCallBlock({ id: "tool 4" })] } })),
  at(24, "result 4", "call 4", aResult("tool 4")),
  at(25, "compaction", null, compactionRow()),
  at(26, "summary", "compaction", compactionSummaryRow()),
  at(27, "recap", "summary", recapRow()),
  at(28, "end 4", "recap", turnDurationRow()),
  // The report of the outer agent.
  at(60, "prompt 5", "end 4", aPrompt(3, { origin: { kind: "peer", from: OUTER_AGENT_ID } })),
  aRequest("5", 61),
  at(62, "call 5", "prompt 5", aCall("5")),
  at(63, "end 5", "call 5", turnDurationRow()),
  costTotalRow(),
];

// Its number is that of the first own prompt of the branch, because both count on from the same row.
const WHAT_THE_ORIGINAL_DID_AFTER_THE_BRANCH: MadeUpRow[] = [
  at(80, "prompt 6", "end 5", aPrompt(4)),
  aRequest("6", 81),
  at(82, "call 6", "prompt 6", aCall("6", { row: { attributionAgent: "miller" } })),
  at(83, "end 6", "call 6", turnDurationRow()),
  costTotalRow({ totalCostUSD: 2.5 }),
];

// Claude Code copies the rows of the active chain, and of these only the ones that have an ID.
const COPIED_ROWS: MadeUpRow[] = [...START, ...TURNS_AFTER_THE_REWIND].filter(
  ({ uuid }: MadeUpRow): boolean => uuid !== undefined,
);

const COPIES_IN_THE_BRANCH: MadeUpRow[] = COPIED_ROWS.map((row: MadeUpRow): MadeUpRow => copiedInto(BRANCH_ID, row));

const OWN_ROWS_OF_THE_BRANCH: MadeUpRow[] = [
  derivedFromRow({ sessions: [namedOriginal("branch")] }),
  derivedFromRow({ sessions: [namedOriginal("branch"), namedOriginal("fork")] }),
  customTitleRow({ customTitle: "Rolls (branch)" }),
  at(70, "command", "end 5", localCommandRow()),
  at(70, "output of the command", "command", localCommandRow({ content: "Done" })),
  at(71, "prompt of the branch", "output of the command", aPrompt(4)),
  aRequest("of the branch", 72),
  at(
    73,
    "call of the branch",
    "prompt of the branch",
    aCall("of the branch", { message: { content: [toolCallBlock({ id: "tool of the branch" })] } }),
  ),
  at(74, "result of the branch", "call of the branch", aResult("tool of the branch")),
  at(75, "end of the branch", "result of the branch", turnDurationRow()),
].map((row: MadeUpRow): MadeUpRow => writtenIn(BRANCH_ID, row));

const OUTER_AGENT_ROWS: MadeUpRow[] = [
  at(3, "prompt 1 for the outer agent", null, forwardedPromptRow()),
  at(12, "prompt 3 for the outer agent", "prompt 1 for the outer agent", forwardedPromptRow()),
  at(17, "prompt of the outer agent", "prompt 3 for the outer agent", agentPromptRow()),
  { ...aRequest("of the outer agent", 30), agentId: OUTER_AGENT_ID },
  at(
    31,
    "call of the outer agent",
    "prompt of the outer agent",
    writtenByAgent(
      aCall("of the outer agent", {
        message: { content: [toolCallBlock({ id: TOOL_THAT_STARTED_INNER, name: "Agent" })] },
      }),
    ),
  ),
  at(
    32,
    "result of the outer agent",
    "call of the outer agent",
    writtenByAgent(aResult(TOOL_THAT_STARTED_INNER, INNER_AGENT_ID)),
  ),
  // Both came a second time.
  at(3, "prompt 1 again", "result of the outer agent", forwardedPromptRow()),
  at(12, "prompt 3 again", "prompt 1 again", forwardedPromptRow()),
  at(50, "report of the inner agent", "prompt 3 again", agentPromptRow({ origin: { kind: "peer" } })),
  at(51, "last call of the outer agent", "report of the inner agent", writtenByAgent(aCall("last of the outer agent"))),
];

const INNER_AGENT_ROWS: MadeUpRow[] = [
  at(3, "prompt 1 for the inner agent", null, forwardedPromptRow()),
  at(12, "prompt 3 for the inner agent", "prompt 1 for the inner agent", forwardedPromptRow()),
  at(32, "prompt of the inner agent", "prompt 3 for the inner agent", agentPromptRow()),
  { ...aRequest("of the inner agent", 40), agentId: INNER_AGENT_ID },
  at(41, "call of the inner agent", "prompt of the inner agent", writtenByAgent(aCall("of the inner agent"))),
].map((row: MadeUpRow): MadeUpRow => ({ ...row, agentId: INNER_AGENT_ID }));

/** A session with a rewind, an agent and an agent of that one, which went on after it was branched. */
export const ORIGINAL: SessionFolder = {
  main: aTranscript(ORIGINAL_ID, [
    { type: "mode", sessionId: ORIGINAL_ID },
    ...START,
    ...REWOUND_TURNS,
    ...TURNS_AFTER_THE_REWIND,
    ...WHAT_THE_ORIGINAL_DID_AFTER_THE_BRANCH,
  ]),
  ...agentsIn(ORIGINAL_ID),
};

/**
 * Its branch, as Claude Code 2.1.358 writes one. The copied rows name the branch, and the files of the agents are the same
 * byte for byte.
 */
export const BRANCH: SessionFolder = {
  main: aBranchTranscript(COPIES_IN_THE_BRANCH),
  ...agentsIn(BRANCH_ID),
};

/**
 * The same branch, as no real one was seen: each copy has an ID of its own and names the copy that it follows. Only
 * `forkedFrom` still says which row it was copied from.
 */
export const BRANCH_WITH_IDS_OF_ITS_OWN: Transcript = aBranchTranscript(
  COPIES_IN_THE_BRANCH.map((copy: MadeUpRow): MadeUpRow => ({
    ...copy,
    uuid: idOfItsOwn(copy.uuid),
    parentUuid: copy.parentUuid === null ? null : idOfItsOwn(copy.parentUuid),
  })),
);

/** A branch of the branch. What it copied twice over still names the first original. */
export const BRANCH_OF_THE_BRANCH: Transcript = aSecondBranchTranscript(
  COPIES_IN_THE_BRANCH.map((copy: MadeUpRow): MadeUpRow => writtenIn(SECOND_BRANCH_ID, copy)),
);

/** A branch of the branch, all of whose copies name the session between. */
export const BRANCH_THAT_NAMES_THE_SESSION_BETWEEN: Transcript = aSecondBranchTranscript(
  COPIES_IN_THE_BRANCH.map((copy: MadeUpRow): MadeUpRow => copiedInto(SECOND_BRANCH_ID, copy)),
);

/** What Claude Code writes for a session: its transcripts, that of the main conversation first, and its small files. */
export interface SessionFolder {
  /** The transcript of the main conversation. */
  main: Transcript;
  /** The transcripts of the agents. */
  agents: Transcript[];
  /** What the small files of the agents say. */
  smallFiles: AgentFile[];
}

function aBranchTranscript(copies: MadeUpRow[]): Transcript {
  const before: MadeUpRow[] = [{ type: "mode" }, { type: "permission-mode" }];

  return aTranscript(BRANCH_ID, [
    ...before.map((row: MadeUpRow): MadeUpRow => writtenIn(BRANCH_ID, row)),
    ...copies,
    ...OWN_ROWS_OF_THE_BRANCH,
  ]);
}

function aSecondBranchTranscript(copiesOfCopies: MadeUpRow[]): Transcript {
  const withAnId: MadeUpRow[] = OWN_ROWS_OF_THE_BRANCH.filter(({ uuid }: MadeUpRow): boolean => uuid !== undefined);

  return aTranscript(SECOND_BRANCH_ID, [
    ...copiesOfCopies,
    ...withAnId.map((row: MadeUpRow): MadeUpRow => copiedInto(SECOND_BRANCH_ID, row)),
    writtenIn(SECOND_BRANCH_ID, at(90, "prompt of the second branch", "end of the branch", aPrompt(5))),
    writtenIn(
      SECOND_BRANCH_ID,
      at(91, "call of the second branch", "prompt of the second branch", aCall("of the second branch")),
    ),
  ]);
}

function aTranscript(sessionId: string, rows: MadeUpRow[]): Transcript {
  const file: TranscriptFile = { path: `bakery/${sessionId}.jsonl`, sessionId, agentId: null };

  return { file, lines: linesOf(rows) };
}

/** Gives a row a time, an ID and the row that it follows. */
function at(second: number, uuid: string, parentUuid: string | null, row: MadeUpRow): MadeUpRow {
  return { ...row, uuid, parentUuid, timestamp: timeAt(second) };
}

function writtenIn(sessionId: string, row: MadeUpRow): MadeUpRow {
  return { ...row, sessionId };
}

function idOfItsOwn(uuid: unknown): string {
  return `copy of ${String(uuid)}`;
}

function aPrompt(turnIndex: number, changes: MadeUpRow = {}): MadeUpRow {
  return promptRow({
    turnPosition: { turnIndex, promptIndex: turnIndex },
    message: { role: "user", content: `Bake batch ${turnIndex}.` },
    ...changes,
  });
}

function aCall(name: string, { row, message }: CallRowChanges = {}): MadeUpRow {
  return callRow({ row: { requestRef: `request ${name}`, ...row }, message: { id: `message ${name}`, ...message } });
}

function agentsIn(sessionId: string): Pick<SessionFolder, "agents" | "smallFiles"> {
  const folder = `bakery/${sessionId}/subagents`;

  return {
    agents: [
      {
        file: { path: `${folder}/agent-${OUTER_AGENT_ID}.jsonl`, sessionId, agentId: OUTER_AGENT_ID },
        lines: linesOf(OUTER_AGENT_ROWS),
      },
      {
        file: { path: `${folder}/agent-${INNER_AGENT_ID}.jsonl`, sessionId, agentId: INNER_AGENT_ID },
        lines: linesOf(INNER_AGENT_ROWS),
      },
    ],
    smallFiles: [
      {
        sessionId,
        agentId: OUTER_AGENT_ID,
        ...readAgentFile(agentFileContent({ toolUseId: TOOL_THAT_STARTED_OUTER, launchedWithDefaults: true })),
      },
      {
        sessionId,
        agentId: INNER_AGENT_ID,
        ...readAgentFile(
          agentFileContent({
            toolUseId: TOOL_THAT_STARTED_INNER,
            parentAgentId: OUTER_AGENT_ID,
            spawnDepth: 2,
            launchedWithDefaults: true,
          }),
        ),
      },
    ],
  };
}

function aRequest(name: string, second: number): MadeUpRow {
  return requestRow({ id: `request ${name}`, timestamp: timeAt(second) });
}

function aResult(toolUseId: string, startedAgentId?: string): MadeUpRow {
  return toolResultRow({
    message: {
      role: "user",
      content: [{ type: "tool_result", tool_use_id: toolUseId, content: "12 rolls", is_error: false }],
    },
    toolUseResult: startedAgentId === undefined ? { stdout: "12 rolls" } : { agentId: startedAgentId },
  });
}

function namedOriginal(via: string): MadeUpRow {
  return { id: ORIGINAL_ID, type: "claude_code_session", via };
}

function timeAt(second: number): string {
  return new Date(Date.UTC(2026, 0, 15, 10, 0, second)).toISOString();
}
