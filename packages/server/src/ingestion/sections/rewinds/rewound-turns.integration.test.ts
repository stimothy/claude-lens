import { expect, test } from "vitest";
import { z } from "zod";

import { ConversationFact, RunningTurn, TranscriptSection, Turn } from "../../../sessions";
import { emptyStore, namedContentsOf, Row, rowsOf, Store } from "../../../sessions/history.test-helper";
import { savingService } from "../../../sessions/session-service.test-helper";
import { readAroundOthers, readInTurns, readLineByLine, readWhole, Transcript } from "../made-up-reading.test-helper";
import { aStep } from "../made-up-step.test-helper";
import { sectionsFrom } from "../section";
import { BRANCH_ID, ExpectedTurn, REWIND_CASES, RewindCase } from "./made-up-rewind.test-helper";

const TURNS_OF_A_CONVERSATION = `
  SELECT turn.turn_index AS number, turn.prompt_row_uuid AS prompt, message.own_turn_index AS own,
    (
      SELECT json_group_array(message_id ORDER BY answered_at) FROM api_call
      WHERE api_call.agent_id = turn.agent_id AND api_call.turn_index = turn.turn_index
    ) AS calls
  FROM turn
  JOIN agent ON agent.id = turn.agent_id
  JOIN session ON session.id = agent.session_id
  LEFT JOIN message ON message.row_uuid = turn.prompt_row_uuid AND message.turn_index = turn.turn_index
  WHERE session.claude_session_id = $sessionId AND agent.claude_agent_id IS $agentId
  ORDER BY turn.turn_index
`;

const TURN_ROW: z.ZodType<ExpectedTurn> = z.object({
  number: z.int(),
  prompt: z.string(),
  own: z.int().nullable(),
  calls: z.string().transform((list: string): string[] => z.array(z.string()).parse(JSON.parse(list))),
});

// The version that numbered every turn as Claude Code does.
const VERSION_WITHOUT_THE_RULE = 3;

const CASES_OF_SEVERAL_FILES: RewindCase[] = REWIND_CASES.filter(({ files }: RewindCase): boolean => files.length > 1);

type Read = (store: Store, files: Transcript[]) => void;

interface RewindReading extends RewindCase {
  reading: string;
  read: Read;
}

test.each(REWIND_CASES)("$about leaves these turns when each file is read whole", (rewind: RewindCase): void => {
  const store: Store = historyAfter(rewind, readWhole);

  expect(turnsIn(store, rewind)).toEqual(rewind.turns);
});

test.each([
  ...withReading(REWIND_CASES, "stops after every line", readLineByLine),
  ...withReading(REWIND_CASES, "comes twice, the second time line by line", readTwice),
  ...withReading(CASES_OF_SEVERAL_FILES, "takes the files in turns, line by line", readInTurns),
  ...withReading(CASES_OF_SEVERAL_FILES, "takes the other file first", (store: Store, files: Transcript[]): void =>
    readWhole(store, files.toReversed()),
  ),
])("$about gives the same history to a reading that $reading", (rewind: RewindReading): void => {
  const whole: Store = historyAfter(rewind, readWhole);

  const other: Store = historyAfter(rewind, rewind.read);

  expect(namedContentsOf(other)).toEqual(namedContentsOf(whole));
});

test.each(REWIND_CASES)(
  "$about gives the same history after a stop between any two rows",
  (rewind: RewindCase): void => {
    const [stopped, ...others]: RewindCase["files"] = rewind.files;
    const whole: Record<string, string[]> = namedContentsOf(historyAfter(rewind, readWhole));

    for (let stop = 1; stop < stopped.lines.length; stop += 1) {
      const store: Store = historyAfter(rewind, (into: Store): void => readAroundOthers(into, stopped, stop, others));

      expect({ stop, history: namedContentsOf(store) }).toEqual({ stop, history: whole });
    }
  },
);

test.each(REWIND_CASES)(
  "$about, stored by the version before the rule, is mended by a new reading, wherever that one stops",
  (rewind: RewindCase): void => {
    const [stopped, ...others]: RewindCase["files"] = rewind.files;
    const expected: ExpectedTurn[] = [...rewind.leftFromBefore, ...rewind.turns].toSorted(byNumber);

    for (let stop = 1; stop < stopped.lines.length; stop += 1) {
      const store: Store = historyAfter(rewind, readWithoutTheRule);
      readAroundOthers(store, stopped, stop, others);

      expect({ stop, turns: turnsIn(store, rewind) }).toEqual({ stop, turns: expected });
    }
  },
);

test("a branch has a turn 1 and an initial prompt only after a rewind to the first prompt before any prompt of its own", (): void => {
  const firstNumbers: [string, number | undefined, unknown][] = REWIND_CASES.filter(
    ({ of }: RewindCase): boolean => of.sessionId === BRANCH_ID,
  ).map((rewind: RewindCase): [string, number | undefined, unknown] => {
    const store: Store = historyAfter(rewind, readLineByLine);

    return [rewind.about, turnsIn(store, rewind)[0]?.number, initialPromptOf(store, BRANCH_ID)];
  });

  expect(firstNumbers).toEqual([
    ["a branch rewound to its first own prompt", 4, null],
    ["a branch rewound to a copied prompt", 4, null],
    ["a branch rewound to turn 1 after its own", 4, null],
    ["a branch rewound to turn 1 at once", 1, "Bake a dozen rolls."],
  ]);
});

function historyAfter({ files }: RewindCase, read: Read): Store {
  const store: Store = emptyStore();
  read(store, files);

  return store;
}

function withReading(cases: RewindCase[], reading: string, read: Read): RewindReading[] {
  return cases.map((rewind: RewindCase): RewindReading => ({ ...rewind, reading, read }));
}

function readTwice(store: Store, files: Transcript[]): void {
  readWhole(store, files);
  readLineByLine(store, files);
}

/** Leaves what the version before the rule stored: each turn under Claude Code's own number. */
function readWithoutTheRule(store: Store, files: Transcript[]): void {
  for (const { file, lines } of files) {
    for (const section of sectionsFrom(aStep(lines, file), null)) {
      savingService(store.repository).save(withOwnNumbers(section));
    }
  }
}

function withOwnNumbers(section: TranscriptSection): TranscriptSection {
  const ownNumbers = new Map<number, number>(
    section.turns.map(({ turnIndex, ownIndex }: Turn): [number, number] => [turnIndex, ownIndex ?? turnIndex]),
  );
  const { turns, messages, turnEnds, calls, progress }: TranscriptSection = section;

  return {
    ...section,
    turns: turns.map((turn: Turn): Turn => ({ ...turn, turnIndex: ownNumberOf(turn) })),
    messages: messages.map(inOwnTurn),
    turnEnds: turnEnds.map(inOwnTurn),
    calls: calls.map(inOwnTurn),
    progress: { ...progress, readerVersion: VERSION_WITHOUT_THE_RULE, runningTurn: null },
  };

  function inOwnTurn<Fact extends ConversationFact>(fact: Fact): Fact {
    return { ...fact, turn: fact.turn === null ? null : { ...fact.turn, turnIndex: ownNumberOf(fact.turn) } };
  }

  function ownNumberOf({ turnIndex }: RunningTurn): number {
    return ownNumbers.get(turnIndex) ?? turnIndex;
  }
}

function turnsIn({ database }: Store, { of }: RewindCase): ExpectedTurn[] {
  return z.array(TURN_ROW).parse(database.prepare(TURNS_OF_A_CONVERSATION).all({ ...of }));
}

function initialPromptOf({ database }: Store, sessionId: string): unknown {
  return rowsOf(database, "session").find(({ claude_session_id: id }: Row): boolean => id === sessionId)
    ?.initial_prompt;
}

function byNumber(one: ExpectedTurn, other: ExpectedTurn): number {
  return one.number - other.number;
}
