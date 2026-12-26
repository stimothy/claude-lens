import { expect, test } from "vitest";

import { FactOwner, RunningTurn, TranscriptIdentity } from "../../sessions";
import { AGENT, agentOf, MAIN, mainOf, UNKNOWN } from "../../sessions/transcript-section.test-helper";
import { PromptFact } from "../../transcripts";
import { Turns } from "./turns";

const MAIN_TRANSCRIPT: TranscriptIdentity = { sessionId: "session-1", agentId: null };
const AGENT_TRANSCRIPT: TranscriptIdentity = { sessionId: "session-1", agentId: "agent-1" };
const THIRD_TURN: RunningTurn = { owner: MAIN, turnIndex: 3 };
const THIRD_TURN_OF_AGENT: RunningTurn = { owner: AGENT, turnIndex: 3 };

interface TurnCase {
  about: string;
  prompt: PromptFact;
  owner: FactOwner;
  started: RunningTurn | null;
  running: RunningTurn | null;
}

test.each<TurnCase>([
  {
    about: "a prompt starts the turn that Claude Code numbers",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: MAIN,
    started: { owner: MAIN, turnIndex: 7 },
    running: { owner: MAIN, turnIndex: 7 },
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
    started: { owner: mainOf("session-2"), turnIndex: 7 },
    running: { owner: mainOf("session-2"), turnIndex: 7 },
  },
  {
    about: "a numbered prompt of an unknown agent ends the turn that was running",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: UNKNOWN,
    started: { owner: UNKNOWN, turnIndex: 7 },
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
  const turns = new Turns(MAIN_TRANSCRIPT, THIRD_TURN);

  const startedTurn: RunningTurn | null = turns.startedBy(prompt, owner);

  expect(startedTurn).toEqual(started);
  expect(turns.running).toEqual(running);
});

test.each<TurnCase>([
  {
    about: "a prompt of the parent starts the next turn",
    prompt: aPrompt({ origin: "coordinator" }),
    owner: AGENT,
    started: { owner: AGENT, turnIndex: 4 },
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
    about: "a numbered prompt of the main conversation starts its turn, and that of the agent goes on",
    prompt: aPrompt({ turnPosition: { turnIndex: 7, promptIndex: 2 } }),
    owner: MAIN,
    started: { owner: MAIN, turnIndex: 7 },
    running: THIRD_TURN_OF_AGENT,
  },
])("in the transcript of an agent, $about", ({ prompt, owner, started, running }: TurnCase): void => {
  const turns = new Turns(AGENT_TRANSCRIPT, THIRD_TURN_OF_AGENT);

  const startedTurn: RunningTurn | null = turns.startedBy(prompt, owner);

  expect(startedTurn).toEqual(started);
  expect(turns.running).toEqual(running);
});

test.each([null, "coordinator", "human"])(
  "the first prompt of an agent starts turn 1, also when %s sent it",
  (origin: string | null): void => {
    const turns = new Turns(AGENT_TRANSCRIPT, null);

    const startedTurn: RunningTurn | null = turns.startedBy(aPrompt({ origin }), AGENT);

    expect(startedTurn).toEqual({ owner: AGENT, turnIndex: 1 });
    expect(turns.running).toEqual({ owner: AGENT, turnIndex: 1 });
  },
);

test("a summary before the first prompt of an agent starts no turn", (): void => {
  const turns = new Turns(AGENT_TRANSCRIPT, null);

  const startedTurn: RunningTurn | null = turns.startedBy(aPrompt({ isCompactionSummary: true }), AGENT);

  expect(startedTurn).toBeNull();
  expect(turns.running).toBeNull();
});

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
