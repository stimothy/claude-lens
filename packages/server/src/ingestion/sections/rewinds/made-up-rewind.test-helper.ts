import { TranscriptFile } from "../../../transcripts";
import {
  AGENT_ID,
  agentPromptRow,
  callRow,
  copiedInto,
  MadeUpRow,
  promptRow,
  SESSION_ID,
  turnDurationRow,
  writtenByAgent,
} from "../../../transcripts/rows/row-builders.test-helper";
import { linesOf, Transcript } from "../made-up-reading.test-helper";
import { AGENT_FILE, MAIN_FILE } from "../made-up-step.test-helper";

/** The session that was made of the made-up one. */
export const BRANCH_ID = "00000000-0000-4000-8000-000000000101";

const BRANCH_FILE: TranscriptFile = { path: "bakery/branch.jsonl", sessionId: BRANCH_ID, agentId: null };

// The row that the first prompt of a session follows.
const START = "start";

const ORIGINAL_ROWS: MadeUpRow[] = [...turn("a", 1, START), ...turn("b", 2, "end of a"), ...turn("c", 3, "end of b")];

/** Every kind of rewind that is known or thought of. Only the first one was seen in a real transcript. */
export const REWIND_CASES: RewindCase[] = [
  inTheOriginal(
    "a rewind to the first prompt",
    [...turn("a", 1, START), ...turn("b", 2, "end of a"), ...turn("a2", 1, START), ...turn("b2", 2, "end of a2")],
    [numbered(1, "a", 1), numbered(2, "b", 2), numbered(3, "a2", 1), numbered(4, "b2", 2)],
  ),
  inTheOriginal(
    "a rewind to a prompt that follows no row",
    [...turn("a", 1, null), ...turn("a2", 1, null), ...turn("b", 2, "end of a2")],
    [numbered(1, "a", 1), numbered(2, "a2", 1), numbered(3, "b", 2)],
  ),
  inTheOriginal(
    "a rewind to a later prompt",
    [...ORIGINAL_ROWS, ...turn("b2", 2, "end of a"), ...turn("c2", 3, "end of b2")],
    [numbered(1, "a", 1), numbered(2, "b", 2), numbered(3, "c", 3), numbered(4, "b2", 2), numbered(5, "c2", 3)],
  ),
  inTheOriginal(
    "a rewind of the last turn",
    [...turn("a", 1, START), ...turn("b", 2, "end of a"), ...turn("b2", 2, "end of a"), ...turn("c", 3, "end of b2")],
    [numbered(1, "a", 1), numbered(2, "b", 2), numbered(3, "b2", 2), numbered(4, "c", 3)],
  ),
  inTheOriginal(
    "three rewinds, two to the same prompt",
    [
      ...ORIGINAL_ROWS,
      ...turn("b2", 2, "end of a"),
      ...turn("b3", 2, "end of a"),
      ...turn("c2", 3, "end of b3"),
      ...turn("a2", 1, START),
      ...turn("b4", 2, "end of a2"),
    ],
    [
      numbered(1, "a", 1),
      numbered(2, "b", 2),
      numbered(3, "c", 3),
      numbered(4, "b2", 2),
      numbered(5, "b3", 2),
      numbered(6, "c2", 3),
      numbered(7, "a2", 1),
      numbered(8, "b4", 2),
    ],
  ),
  inTheOriginal(
    "a rewind of a turn without a call",
    [...turn("a", 1, START), prompt("b", 2, "end of a"), ...turn("b2", 2, "end of a"), ...turn("c", 3, "end of b2")],
    [numbered(1, "a", 1), { ...numbered(2, "b", 2), calls: [] }, numbered(3, "b2", 2), numbered(4, "c", 3)],
  ),
  // The one pair with the same number that was seen without a rewind. The second prompt did not follow the same row. The
  // rewind after it goes back to the first of the two, whose ID sorts last, so that no other one can pass for it.
  inTheOriginal(
    "two prompts at nearly the same time",
    [
      ...turn("a", 1, START),
      ...turn("a2", 1, START),
      prompt("b", 2, "end of a2"),
      ...turn("also b", 2, "b"),
      ...turn("b2", 2, "end of a2"),
      ...turn("c", 3, "end of b2"),
    ],
    [
      numbered(1, "a", 1),
      numbered(2, "a2", 1),
      { ...numbered(3, "b", 2), calls: ["call of also b"] },
      numbered(4, "b2", 2),
      numbered(5, "c", 3),
    ],
  ),
  inTheOriginal(
    "a prompt whose row stands twice",
    [
      ...turn("a", 1, START),
      prompt("b", 2, "end of a"),
      call("call of b", "b"),
      prompt("b", 2, "end of a"),
      call("next call of b", "b"),
      ...turn("c", 3, "end of a"),
    ],
    [numbered(1, "a", 1), { ...numbered(2, "b", 2), calls: ["call of b", "next call of b"] }, numbered(3, "c", 3)],
  ),
  inTheBranch(
    "a branch rewound to its first own prompt",
    [
      ...turn("d", 4, "end of c"),
      ...turn("e", 5, "end of d"),
      ...turn("d2", 4, "end of c"),
      ...turn("e2", 5, "end of d2"),
    ],
    [numbered(4, "d", 4), numbered(5, "e", 5), numbered(6, "d2", 4), numbered(7, "e2", 5)],
  ),
  inTheBranch(
    "a branch rewound to a copied prompt",
    [...turn("d", 4, "end of c"), ...turn("b2", 2, "end of a"), ...turn("c2", 3, "end of b2")],
    [numbered(4, "d", 4), numbered(5, "b2", 2), numbered(6, "c2", 3)],
    [empty(2, "b2"), empty(3, "c2")],
  ),
  inTheBranch(
    "a branch rewound to turn 1 after its own",
    [...turn("d", 4, "end of c"), ...turn("a2", 1, START), ...turn("b2", 2, "end of a2")],
    [numbered(4, "d", 4), numbered(5, "a2", 1), numbered(6, "b2", 2)],
    [empty(1, "a2"), empty(2, "b2")],
  ),
  inTheBranch(
    "a branch rewound to turn 1 at once",
    [...turn("a2", 1, START), ...turn("b2", 2, "end of a2")],
    [numbered(1, "a2", 1), numbered(2, "b2", 2)],
  ),
  {
    about: "an agent of a rewound conversation",
    files: [transcriptOfAnAgent(), aRewoundConversation()],
    of: { sessionId: SESSION_ID, agentId: AGENT_ID },
    turns: [
      { number: 1, prompt: "task", own: null, calls: ["call of task"] },
      { number: 2, prompt: "next task", own: null, calls: ["call of next task", "last call of next task"] },
    ],
    leftFromBefore: [],
  },
  {
    about: "a prompt of it in the file of an agent",
    files: [aRewoundConversation(), transcriptOfAnAgent()],
    of: { sessionId: SESSION_ID, agentId: null },
    turns: [numbered(1, "a", 1), numbered(2, "b", 2), numbered(3, "a2", 1), numbered(4, "b2", 2)],
    leftFromBefore: [],
  },
];

/** A turn as the history has it at the end. */
export interface ExpectedTurn {
  /** The number that it is counted with. */
  number: number;
  /** The prompt that started it. */
  prompt: string;
  /** The number that Claude Code gave that prompt, or `null` for one of an agent. */
  own: number | null;
  /** The calls that were made in it. */
  calls: string[];
}

/** Transcripts with a rewind and the turns that every reading of them has to end with. */
export interface RewindCase {
  /** What the case is about. */
  about: string;
  /** The transcripts. The first one is the one that is cut. */
  files: [Transcript, ...Transcript[]];
  /** The conversation that the turns are of. */
  of: { sessionId: string; agentId: string | null };
  /** Its turns, in their order. */
  turns: ExpectedTurn[];
  /** The turns that the version before the rule stored under numbers that no turn has now. Nothing takes them away. */
  leftFromBefore: ExpectedTurn[];
}

function inTheOriginal(about: string, rows: MadeUpRow[], turns: ExpectedTurn[]): RewindCase {
  return {
    about,
    files: [aTranscript(MAIN_FILE, rows)],
    of: { sessionId: SESSION_ID, agentId: null },
    turns,
    leftFromBefore: [],
  };
}

/** A branch that begins with copies of three turns, beside the session that it was made of. */
function inTheBranch(
  about: string,
  ownRows: MadeUpRow[],
  turns: ExpectedTurn[],
  leftFromBefore: ExpectedTurn[] = [],
): RewindCase {
  const copies: MadeUpRow[] = ORIGINAL_ROWS.map((row: MadeUpRow): MadeUpRow => copiedInto(BRANCH_ID, row));
  const branch: Transcript = aTranscript(BRANCH_FILE, [
    ...copies,
    ...ownRows.map((row: MadeUpRow): MadeUpRow => ({ ...row, sessionId: BRANCH_ID })),
  ]);

  return {
    about,
    files: [branch, aTranscript(MAIN_FILE, ORIGINAL_ROWS)],
    of: { sessionId: BRANCH_ID, agentId: null },
    turns,
    leftFromBefore,
  };
}

function aRewoundConversation(): Transcript {
  return aTranscript(MAIN_FILE, [
    ...turn("a", 1, START),
    ...turn("b", 2, "end of a"),
    ...turn("a2", 1, START),
    ...turn("b2", 2, "end of a2"),
  ]);
}

/** Its last turn holds a prompt that names the main conversation, with a number that would be a rewind there. */
function transcriptOfAnAgent(): Transcript {
  return aTranscript(AGENT_FILE, [
    { ...agentPromptRow(), uuid: "task" },
    writtenByAgent(call("call of task", "task")),
    { ...agentPromptRow({ origin: { kind: "coordinator" } }), uuid: "next task" },
    writtenByAgent(call("call of next task", "next task")),
    prompt("stranger", 1, START),
    writtenByAgent(call("last call of next task", "stranger")),
  ]);
}

/** Puts rows into a file, each a second after the one before it. */
function aTranscript(file: TranscriptFile, rows: MadeUpRow[]): Transcript {
  const timed: MadeUpRow[] = rows.map((row: MadeUpRow, index: number): MadeUpRow => ({
    ...row,
    timestamp: new Date(Date.UTC(2026, 0, 15, 10, 0, index)).toISOString(),
  }));

  return { file, lines: linesOf(timed) };
}

/** What a turn leaves behind that made one call. */
function numbered(number: number, name: string, own: number): ExpectedTurn {
  return { number, prompt: name, own, calls: [`call of ${name}`] };
}

/** What is left of a turn whose prompt and calls now have another number. */
function empty(number: number, name: string): ExpectedTurn {
  return { number, prompt: name, own: null, calls: [] };
}

/** The rows of a turn: its prompt, a call and its end. */
function turn(name: string, turnIndex: number, follows: string | null): MadeUpRow[] {
  const answer: MadeUpRow = call(`call of ${name}`, name);

  return [
    prompt(name, turnIndex, follows),
    answer,
    { ...turnDurationRow(), uuid: `end of ${name}`, parentUuid: answer.uuid },
  ];
}

function prompt(name: string, turnIndex: number, follows: string | null): MadeUpRow {
  return promptRow({ uuid: name, parentUuid: follows, turnPosition: { turnIndex, promptIndex: turnIndex } });
}

function call(name: string, follows: string): MadeUpRow {
  return callRow({ row: { uuid: name, parentUuid: follows }, message: { id: name } });
}
