import { SQLOutputValue } from "node:sqlite";
import { expect, test } from "vitest";

import { ApiCall } from "../calls/api-call";
import { FactOwner } from "../fact-owner";
import { emptyStore, Row, rowsOf, Store, Table } from "../history.test-helper";
import { TranscriptSection } from "../transcript-section";
import {
  aCall,
  aCompaction,
  AGENT,
  aMessage,
  anApiError,
  aRecap,
  aRequest,
  aSection,
  aTurn,
  aTurnEnd,
  MAIN,
  mainOf,
} from "../transcript-section.test-helper";
import { Message } from "./message";
import { Turn } from "./turn";

test("the turns of a better reading replace those of an earlier one that had missed a prompt", (): void => {
  const { database, repository }: Store = emptyStore();
  const first: Turn = aTurn({ owner: AGENT, promptRowUuid: "prompt-a", time: new Date(100) });
  const missed: Turn = aTurn({ owner: AGENT, turnIndex: 2, promptRowUuid: "prompt-b", time: new Date(200) });
  const last: Turn = aTurn({ owner: AGENT, promptRowUuid: "prompt-c", time: new Date(300) });
  repository.save(
    aSection({
      turns: [first, { ...last, turnIndex: 2 }],
      calls: [aCall({ owner: AGENT, turn: { owner: AGENT, turnIndex: 1 }, time: new Date(250) })],
    }),
  );

  repository.save(
    aSection({
      turns: [first, missed, { ...last, turnIndex: 3 }],
      calls: [aCall({ owner: AGENT, turn: { owner: AGENT, turnIndex: 2 }, time: new Date(250) })],
    }),
  );

  expect(rowsOf(database, "turn")).toEqual([
    expect.objectContaining({ turn_index: 1, prompt_row_uuid: "prompt-a", started_at: 100 }),
    expect.objectContaining({ turn_index: 2, prompt_row_uuid: "prompt-b", started_at: 200 }),
    expect.objectContaining({ turn_index: 3, prompt_row_uuid: "prompt-c", started_at: 300 }),
  ]);
  expect(rowsOf(database, "api_call")).toEqual([expect.objectContaining({ turn_index: 2 })]);
});

test("a later prompt changes nothing about a turn, and the one that started it can change what is known of it", (): void => {
  const { database, repository }: Store = emptyStore();
  const secondPrompt: Turn = aTurn({ promptRowUuid: "prompt-2", time: new Date(9000), origin: "peer" });
  repository.save(aSection({ turns: [aTurn(), secondPrompt] }));
  const [turnBefore]: Row[] = rowsOf(database, "turn");

  repository.save(
    aSection({
      turns: [
        aTurn({ promptIndex: 7, time: new Date(2001), origin: "peer", promptSource: "queued", rowSource: "harness" }),
        secondPrompt,
      ],
    }),
  );

  expect(turnBefore).toMatchObject({ prompt_row_uuid: "prompt-1", started_at: 2000, origin: "human" });
  expect(rowsOf(database, "turn")).toEqual([
    {
      ...turnBefore,
      prompt_index: 7,
      started_at: 2001,
      origin: "peer",
      prompt_source: "queued",
      row_source: "harness",
    },
  ]);
});

test.each<[string, Date]>([
  ["later", new Date(9000)],
  ["at the same time", new Date(2000)],
])(
  "a prompt that was sent %s takes over a turn whose prompt has another number of Claude Code, so that an earlier count is replaced",
  (_case: string, time: Date): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(
      aSection({
        turns: [aTurn({ turnIndex: 3, ownIndex: 3 })],
        messages: [aMessage({ turn: null, ownPosition: { turnIndex: 3, promptIndex: 3 } })],
      }),
    );

    repository.save(
      aSection({ turns: [aTurn({ turnIndex: 3, ownIndex: 1, promptRowUuid: "prompt after a rewind", time })] }),
    );

    expect(rowsOf(database, "turn")).toEqual([
      expect.objectContaining({ turn_index: 3, prompt_row_uuid: "prompt after a rewind", started_at: time.getTime() }),
    ]);
  },
);

test.each<[string, Turn[], string | null]>([
  ["the prompt that starts turn 1 of the main conversation", [aTurn()], "Bake a cake"],
  [
    "the first saved of two prompts with the same position and time",
    [aTurn(), aTurn({ promptRowUuid: "prompt-2", initialText: "Another text" })],
    "Bake a cake",
  ],
  [
    "an earlier prompt with the same position that is read later",
    [aTurn(), aTurn({ promptRowUuid: "prompt-0", time: new Date(1999), initialText: "Bake a loaf" })],
    "Bake a loaf",
  ],
  ["the same prompt, read better", [aTurn(), aTurn({ initialText: "Bake two cakes" })], "Bake two cakes"],
  ["no prompt that has lost its text since", [aTurn(), aTurn({ initialText: null })], null],
  ["no prompt of a later turn", [aTurn({ turnIndex: 2 })], null],
  ["no prompt of another agent", [aTurn({ owner: AGENT })], null],
  ["no prompt of another session", [aTurn({ owner: mainOf("session-2") })], null],
])("the text that a session keeps is that of %s", (_case: string, turns: Turn[], expected: string | null): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection());

  repository.save(aSection({ turns }));

  expect(rowsOf(database, "session")[0]).toEqual({
    id: 1,
    claude_session_id: "session-1",
    initial_prompt: expected,
  });
});

test.each<[string, Table, Partial<TranscriptSection>, Partial<TranscriptSection>, Row]>([
  [
    "message",
    "message",
    { messages: [aMessage()] },
    {
      messages: [
        aMessage({
          turn: null,
          time: new Date(2001),
          kind: "queuedMessage",
          origin: null,
          promptSource: null,
          rowSource: null,
          ownPosition: null,
          followsRowUuid: null,
        }),
      ],
    },
    {
      row_uuid: "prompt-1",
      agent_id: 1,
      turn_index: 1,
      kind: "queuedMessage",
      sent_at: 2001,
      origin: null,
      prompt_source: null,
      row_source: null,
      own_turn_index: null,
      own_prompt_index: null,
      follows_row_uuid: "row-0",
    },
  ],
  [
    "end of a turn",
    "turn_end",
    { turnEnds: [aTurnEnd()] },
    { turnEnds: [aTurnEnd({ turn: null, time: new Date(4501), durationInMilliseconds: null })] },
    { row_uuid: "end-1", agent_id: 1, turn_index: 1, ended_at: 4501, duration_in_milliseconds: null },
  ],
  [
    "compaction",
    "compaction",
    { compactions: [aCompaction()] },
    {
      compactions: [
        aCompaction({
          turn: null,
          time: new Date(4401),
          trigger: null,
          tokensBefore: null,
          tokensAfter: null,
          droppedTokensSoFar: null,
          durationInMilliseconds: null,
          wasPrepared: null,
        }),
      ],
    },
    {
      row_uuid: "compaction-1",
      agent_id: 1,
      turn_index: 1,
      occurred_at: 4401,
      set_off_by: null,
      tokens_before: null,
      tokens_after: null,
      dropped_tokens_so_far: null,
      duration_in_milliseconds: null,
      was_prepared: null,
    },
  ],
  [
    "recap",
    "recap",
    { recaps: [aRecap()] },
    { recaps: [aRecap({ turn: null, time: new Date(9001), text: null })] },
    { row_uuid: "recap-1", agent_id: 1, turn_index: 1, written_at: 9001, text: null },
  ],
])(
  "a %s that is read again is replaced also by what the reader now holds back, except for its place in the conversation",
  (
    _case: string,
    table: Table,
    first: Partial<TranscriptSection>,
    again: Partial<TranscriptSection>,
    expected: Row,
  ): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ turns: [aTurn()], ...first }));

    repository.save(aSection(again));

    expect(rowsOf(database, table)).toEqual([expected]);
  },
);

test.each<[string, Partial<Message>, string | null]>([
  ["the row that the same message names now", { followsRowUuid: "row-9" }, "row-9"],
  ["the known one, when the message names none now", { followsRowUuid: null }, "row-0"],
  ["the known one, when a message of another owner names another", { owner: AGENT, followsRowUuid: "row-9" }, "row-0"],
])("the row that a message follows is %s", (_case: string, again: Partial<Message>, expected: string | null): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ messages: [aMessage({ turn: null })] }));

  repository.save(aSection({ messages: [aMessage({ turn: null, ...again })] }));

  expect(rowsOf(database, "message")).toEqual([expect.objectContaining({ follows_row_uuid: expected })]);
});

test("two prompts of one turn are both kept, each with the place that its row gives", (): void => {
  const { database, repository }: Store = emptyStore();
  const secondPrompt: Partial<Message> = {
    rowUuid: "prompt-2",
    time: new Date(6000),
    ownPosition: { turnIndex: 1, promptIndex: 2 },
  };

  repository.save(
    aSection({
      turns: [aTurn(), aTurn({ promptRowUuid: "prompt-2", time: new Date(6000) })],
      messages: [aMessage(), aMessage(secondPrompt), aMessage({ rowUuid: "note-1", ownPosition: null })],
    }),
  );

  expect(rowsOf(database, "turn")).toEqual([expect.objectContaining({ prompt_row_uuid: "prompt-1" })]);
  expect(rowsOf(database, "message")).toEqual([
    expect.objectContaining({ row_uuid: "note-1", turn_index: 1, own_turn_index: null, own_prompt_index: null }),
    expect.objectContaining({
      row_uuid: "prompt-1",
      own_turn_index: 1,
      own_prompt_index: 6,
      follows_row_uuid: "row-0",
    }),
    expect.objectContaining({
      row_uuid: "prompt-2",
      own_turn_index: 1,
      own_prompt_index: 2,
      follows_row_uuid: "row-0",
    }),
  ]);
});

test("a compaction whose summary was not written ahead of time is told from one that does not say", (): void => {
  const { database, repository }: Store = emptyStore();

  repository.save(aSection({ compactions: [aCompaction({ turn: null, wasPrepared: false })] }));

  expect(rowsOf(database, "compaction")).toEqual([expect.objectContaining({ was_prepared: 0 })]);
});

test.each<[string, Partial<TranscriptSection>, number]>([
  ["a turn", { turns: [aTurn({ time: new Date(8000) })] }, 8000],
  ["a prompt that started none", { turns: [aTurn({ promptRowUuid: "prompt-2", time: new Date(8000) })] }, 5000],
  ["a call", { calls: [aCall({ time: new Date(8000) })] }, 8000],
  ["a request", { requests: [aRequest({ time: new Date(8000) })] }, 8000],
  ["an error", { apiErrors: [anApiError({ time: new Date(8000) })] }, 8000],
  ["the end of a turn", { turnEnds: [aTurnEnd({ time: new Date(8000) })] }, 8000],
  ["a compaction", { compactions: [aCompaction({ time: new Date(8000) })] }, 8000],
  ["a message", { messages: [aMessage({ time: new Date(8000) })] }, 5000],
  ["a recap", { recaps: [aRecap({ time: new Date(8000) })] }, 5000],
  ["an earlier call", { calls: [aCall({ time: new Date(100) })] }, 5000],
  [
    "calls that are not in the order of their times",
    { calls: [aCall({ time: new Date(8000) }), aCall({ messageId: "message-2", time: new Date(7000) })] },
    8000,
  ],
  ["nothing that has a time", {}, 5000],
])(
  "an agent was last active at the latest time of what it did, after %s",
  (_case: string, changes: Partial<TranscriptSection>, expected: number): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ turns: [aTurn({ time: new Date(5000) })] }));

    repository.save(aSection(changes));

    expect(rowsOf(database, "agent")).toEqual([expect.objectContaining({ last_active_at: expected })]);
  },
);

test("each agent of a section is active at its own times", (): void => {
  const { database, repository }: Store = emptyStore();
  const owners: FactOwner[] = [MAIN, AGENT];

  repository.save(
    aSection({
      calls: owners.map((owner: FactOwner, index: number): ApiCall =>
        aCall({ owner, messageId: `message-${index}`, time: new Date(100 + index), turn: null }),
      ),
    }),
  );

  expect(rowsOf(database, "agent").map((agent: Row): SQLOutputValue | undefined => agent.last_active_at)).toEqual([
    100, 101,
  ]);
});
