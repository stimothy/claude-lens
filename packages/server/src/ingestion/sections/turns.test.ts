import { expect, test } from "vitest";

import { FactOwner, NumberedPrompt, RunningTurn, TranscriptIdentity } from "../../sessions";
import { AGENT, agentOf, MAIN, mainOf, UNKNOWN } from "../../sessions/transcript-section.test-helper";
import { PromptFact } from "../../transcripts";
import { PlacedPrompt, StartedTurn, Turns } from "./turns";

const MAIN_TRANSCRIPT: TranscriptIdentity = { sessionId: "session-1", agentId: null };
const AGENT_TRANSCRIPT: TranscriptIdentity = { sessionId: "session-1", agentId: "agent-1" };
const THIRD_TURN: RunningTurn = { owner: MAIN, turnIndex: 3 };
// Two turns were rewound before, so Claude Code calls the running turn its first one.
const PROMPT_OF_THIRD_TURN: NumberedPrompt = { rowUuid: "prompt of turn 3", ownIndex: 1, followsRowUuid: "start" };
const THIRD_TURN_OF_AGENT: RunningTurn = { owner: AGENT, turnIndex: 3 };

interface TurnCase {
  about: string;
  prompt: PromptFact;
  owner: FactOwner;
  started: StartedTurn | null;
  running: RunningTurn | null;
}

test.each<TurnCase>([
  {
    about: "a prompt starts the turn that Claude Code numbers, moved by the turns that were rewound",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: MAIN,
    started: { owner: MAIN, turnIndex: 9, ownIndex: 7 },
    running: { owner: MAIN, turnIndex: 9 },
  },
  {
    about: "a prompt of the parent without a number starts none",
    prompt: aPrompt({ origin: "coordinator" }),
    owner: MAIN,
    started: null,
    running: THIRD_TURN,
  },
  {
    about: "a prompt of another session that does not say it is a copy starts its turn there",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: mainOf("session-2"),
    started: { owner: mainOf("session-2"), turnIndex: 7, ownIndex: null },
    running: { owner: mainOf("session-2"), turnIndex: 7 },
  },
  {
    about: "a numbered prompt of an unknown agent ends the turn that was running",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: UNKNOWN,
    started: { owner: UNKNOWN, turnIndex: 7, ownIndex: null },
    running: { owner: UNKNOWN, turnIndex: 7 },
  },
  {
    about: "a prompt of an agent starts none, whatever it says",
    prompt: aPrompt({ origin: "coordinator", turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: AGENT,
    started: null,
    running: THIRD_TURN,
  },
])("in the transcript of a main conversation, $about", ({ prompt, owner, started, running }: TurnCase): void => {
  const turns = new Turns(MAIN_TRANSCRIPT, THIRD_TURN, PROMPT_OF_THIRD_TURN);

  const startedTurn: StartedTurn | null = turns.startedBy({
    prompt,
    owner,
    rowUuid: "row 10",
    followsRowUuid: "row 9",
  });

  expect(startedTurn).toEqual(started);
  expect(turns.running).toEqual(running);
});

test.each<TurnCase>([
  {
    about: "a prompt of the parent starts the next turn",
    prompt: aPrompt({ origin: "coordinator" }),
    owner: AGENT,
    started: { owner: AGENT, turnIndex: 4, ownIndex: null },
    running: { owner: AGENT, turnIndex: 4 },
  },
  {
    about: "a prompt of the user starts none",
    prompt: aPrompt({ origin: "human" }),
    owner: AGENT,
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
  {
    about: "a prompt that does not say who sent it starts none",
    prompt: aPrompt({ origin: null }),
    owner: AGENT,
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
  {
    about: "a summary starts none, also when the parent caused it",
    prompt: aPrompt({ origin: "coordinator", isCompactionSummary: true }),
    owner: AGENT,
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
  {
    about: "a prompt of another agent does not count",
    prompt: aPrompt({ origin: "coordinator" }),
    owner: agentOf("session-1", "agent-2"),
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
  {
    about: "a prompt of an agent of the same ID in another session does not count",
    prompt: aPrompt({ origin: "coordinator" }),
    owner: agentOf("session-2", "agent-1"),
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
  {
    about: "a numbered prompt of the main conversation starts none, and that of the agent goes on",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: MAIN,
    started: null,
    running: THIRD_TURN_OF_AGENT,
  },
])("in the transcript of an agent, $about", ({ prompt, owner, started, running }: TurnCase): void => {
  const turns = new Turns(AGENT_TRANSCRIPT, THIRD_TURN_OF_AGENT, null);

  const startedTurn: StartedTurn | null = turns.startedBy({
    prompt,
    owner,
    rowUuid: "row 10",
    followsRowUuid: "row 9",
  });

  expect(startedTurn).toEqual(started);
  expect(turns.running).toEqual(running);
});

test.each([null, "coordinator", "human"])(
  "the first prompt of an agent starts turn 1, also when %s sent it",
  (origin: string | null): void => {
    const turns = new Turns(AGENT_TRANSCRIPT, null, null);

    const startedTurn: StartedTurn | null = turns.startedBy({
      prompt: aPrompt({ origin }),
      owner: AGENT,
      rowUuid: "row 1",
      followsRowUuid: null,
    });

    expect(startedTurn).toEqual({ owner: AGENT, turnIndex: 1, ownIndex: null });
    expect(turns.running).toEqual({ owner: AGENT, turnIndex: 1 });
  },
);

test("a summary before the first prompt of an agent starts no turn", (): void => {
  const turns = new Turns(AGENT_TRANSCRIPT, null, null);

  const startedTurn: StartedTurn | null = turns.startedBy({
    prompt: aPrompt({ isCompactionSummary: true }),
    owner: AGENT,
    rowUuid: "row 1",
    followsRowUuid: null,
  });

  expect(startedTurn).toBeNull();
  expect(turns.running).toBeNull();
});

test.each<[string, NumberedPrompt, NumberedPrompt, number | null]>([
  ["one more turn", numbered(4, "end of 3"), numbered(5, "end of 4"), 8],
  ["a number that was passed over", numbered(4, "end of 3"), numbered(6, "end of 4"), 9],
  ["a smaller number", numbered(4, "end of 3"), numbered(2, "end of 1"), 8],
  ["the same number after the same row", numbered(4, "end of 3"), numbered(4, "end of 3"), 8],
  ["the same number, with neither following a row", numbered(1, null), numbered(1, null), 8],
  ["the same number after another row", numbered(4, "end of 3"), numbered(4, "prompt 4"), null],
  ["the same number after no row", numbered(4, "end of 3"), numbered(4, null), null],
])(
  "a prompt with %s is compared with the prompt that started the running turn, which is the seventh",
  (_case: string, runningPrompt: NumberedPrompt, next: NumberedPrompt, expected: number | null): void => {
    const turns = new Turns(MAIN_TRANSCRIPT, { owner: MAIN, turnIndex: 7 }, { ...runningPrompt, rowUuid: "running" });

    const started: StartedTurn | null = turns.startedBy(placed(next));

    expect(started?.turnIndex ?? null).toBe(expected);
    expect(turns.running?.turnIndex).toBe(expected ?? 7);
  },
);

test("the row of the running prompt starts no other turn when it comes again, and the count goes on", (): void => {
  const turns = new Turns(MAIN_TRANSCRIPT, THIRD_TURN, PROMPT_OF_THIRD_TURN);

  const again: StartedTurn | null = turns.startedBy(placed(PROMPT_OF_THIRD_TURN));
  const next: StartedTurn | null = turns.startedBy(placed(numbered(2, "end of 3")));

  expect(again).toEqual({ owner: MAIN, turnIndex: 3, ownIndex: 1 });
  expect(next).toEqual({ owner: MAIN, turnIndex: 4, ownIndex: 2 });
});

test("a second prompt of the running turn does not become the one that later prompts are compared with", (): void => {
  const turns = new Turns(MAIN_TRANSCRIPT, null, null);
  turns.startedBy(placed(numbered(1, "start")));
  turns.startedBy(placed(numbered(1, "prompt 1")));

  const started: StartedTurn | null = turns.startedBy(placed({ ...numbered(1, "start"), rowUuid: "after the rewind" }));

  expect(started).toEqual({ owner: MAIN, turnIndex: 2, ownIndex: 1 });
});

test.each<[string, FactOwner]>([
  ["another session", mainOf("session-2")],
  ["an unknown agent", UNKNOWN],
])(
  "after a turn of %s, the count begins anew with the number of Claude Code",
  (_case: string, owner: FactOwner): void => {
    const inOneGo = new Turns(MAIN_TRANSCRIPT, THIRD_TURN, PROMPT_OF_THIRD_TURN);
    const other: StartedTurn | null = inOneGo.startedBy({ ...placed(numbered(1, "start")), owner });
    // The history knows the prompt of another session too.
    const afterAStop = new Turns(MAIN_TRANSCRIPT, other, numbered(1, "start"));

    const started: (StartedTurn | null)[] = [inOneGo, afterAStop].map((turns: Turns): StartedTurn | null =>
      turns.startedBy(placed(numbered(1, "start"))),
    );

    expect(started).toEqual(Array.from({ length: 2 }, (): StartedTurn => ({ owner: MAIN, turnIndex: 1, ownIndex: 1 })));
  },
);

function placed({ rowUuid, ownIndex, followsRowUuid }: NumberedPrompt): PlacedPrompt {
  return {
    prompt: aPrompt({ turnPosition: { turnIndex: ownIndex, promptIndex: ownIndex } }),
    owner: MAIN,
    rowUuid,
    followsRowUuid,
  };
}

function numbered(ownIndex: number, followsRowUuid: string | null): NumberedPrompt {
  return { rowUuid: `prompt ${ownIndex} after ${followsRowUuid ?? "nothing"}`, ownIndex, followsRowUuid };
}

function aPrompt(changes: Partial<PromptFact> = {}): PromptFact {
  return {
    kind: "prompt",
    turnPosition: null,
    isCompactionSummary: false,
    origin: null,
    promptSource: null,
    rowSource: null,
    initialText: null,
    ...changes,
  };
}
