import { expect, test } from "vitest";

import { RunningTurn } from "./conversation/conversation-fact";
import { FactOwner } from "./fact-owner";
import { contentsOf, emptyStore, ownedRowsOf, Row, Store, Table } from "./history.test-helper";
import { TranscriptSection } from "./transcript-section";
import {
  aCall,
  aCompaction,
  AGENT,
  agentOf,
  aMessage,
  anApiError,
  aRecap,
  aRequest,
  aSection,
  aTurn,
  aTurnEnd,
  FIRST_TURN,
  MAIN,
  mainOf,
  UNKNOWN,
} from "./transcript-section.test-helper";

const CLAIMED_FACTS: [Table, (claim: Claim) => Partial<TranscriptSection>][] = [
  ["api_call", (claim: Claim): Partial<TranscriptSection> => ({ calls: [aCall(claim)] })],
  ["api_request", (claim: Claim): Partial<TranscriptSection> => ({ requests: [aRequest(claim)] })],
  ["api_error", (claim: Claim): Partial<TranscriptSection> => ({ apiErrors: [anApiError(claim)] })],
  ["message", (claim: Claim): Partial<TranscriptSection> => ({ messages: [aMessage(claim)] })],
  ["turn_end", (claim: Claim): Partial<TranscriptSection> => ({ turnEnds: [aTurnEnd(claim)] })],
  ["compaction", (claim: Claim): Partial<TranscriptSection> => ({ compactions: [aCompaction(claim)] })],
  ["recap", (claim: Claim): Partial<TranscriptSection> => ({ recaps: [aRecap(claim)] })],
];

/** Whose a fact is said to be, and in which turn. */
interface Claim {
  owner: FactOwner;
  turn: RunningTurn | null;
}

test.each(CLAIMED_FACTS)(
  "a row of %s goes over from the unknown agent to a known one, and never back",
  (table: Table, factOf: (claim: Claim) => Partial<TranscriptSection>): void => {
    const doubtful: TranscriptSection = aSection(factOf({ owner: UNKNOWN, turn: FIRST_TURN }));
    const certain: TranscriptSection = aSection({ turns: [aTurn()], ...factOf({ owner: MAIN, turn: FIRST_TURN }) });

    const doubtfulFirst: Row[] = rowsAfterSaving(table, [doubtful, certain]);
    const certainFirst: Row[] = rowsAfterSaving(table, [certain, doubtful]);

    expect(doubtfulFirst).toEqual([expect.objectContaining({ owner: null, turn_index: 1 })]);
    expect(certainFirst).toEqual(doubtfulFirst);
  },
);

test.each(CLAIMED_FACTS)(
  "a row of %s stays with its first owner when another one that is known claims it",
  (table: Table, factOf: (claim: Claim) => Partial<TranscriptSection>): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(aSection({ turns: [aTurn()], ...factOf({ owner: MAIN, turn: FIRST_TURN }) }));
    const [rowBefore]: Row[] = ownedRowsOf(database, table);

    repository.save(aSection(factOf({ owner: AGENT, turn: null })));
    repository.save(aSection(factOf({ owner: mainOf("session-2"), turn: null })));

    expect(rowBefore).toMatchObject({ owner: null, turn_index: 1 });
    expect(ownedRowsOf(database, table)).toEqual([rowBefore]);
  },
);

test.each(CLAIMED_FACTS)(
  "a row of %s does not go over from the unknown agent to another session",
  (table: Table, factOf: (claim: Claim) => Partial<TranscriptSection>): void => {
    const rows: Row[] = rowsAfterSaving(table, [
      aSection(factOf({ owner: UNKNOWN, turn: null })),
      aSection(factOf({ owner: mainOf("session-2"), turn: null })),
    ]);

    expect(rows).toEqual([expect.objectContaining({ owner: "<unknown>" })]);
  },
);

test.each(CLAIMED_FACTS)(
  "a row of %s has the running turn of its file only when its owner started that turn",
  (table: Table, factOf: (claim: Claim) => Partial<TranscriptSection>): void => {
    const turnsInDatabase: (number | null)[] = [
      MAIN,
      UNKNOWN,
      AGENT,
      mainOf("session-0"),
      agentOf("session-0", "x"),
    ].map((owner: FactOwner): number | null => {
      const [row]: Row[] = rowsAfterSaving(table, [
        aSection({ turns: [aTurn()], ...factOf({ owner, turn: FIRST_TURN }) }),
      ]);

      return row?.turn_index as number | null;
    });

    expect(turnsInDatabase).toEqual([1, null, null, null, null]);
  },
);

test.each(CLAIMED_FACTS)(
  "a row of %s keeps its turn when a reading knows none, and changes to another one that a reading knows",
  (table: Table, factOf: (claim: Claim) => Partial<TranscriptSection>): void => {
    const known: TranscriptSection = aSection({
      turns: [aTurn(), aTurn({ turnIndex: 2, promptRowUuid: "prompt-2" })],
      ...factOf({ owner: MAIN, turn: FIRST_TURN }),
    });
    const notKnown: TranscriptSection = aSection(factOf({ owner: MAIN, turn: null }));
    const another: TranscriptSection = aSection(factOf({ owner: MAIN, turn: { owner: MAIN, turnIndex: 2 } }));

    const afterNone: Row[] = rowsAfterSaving(table, [known, notKnown]);
    const afterAnother: Row[] = rowsAfterSaving(table, [known, another]);

    expect(afterNone).toEqual([expect.objectContaining({ turn_index: 1 })]);
    expect(afterAnother).toEqual([expect.objectContaining({ turn_index: 2 })]);
  },
);

test("a prompt whose owner is not known starts no turn, and nothing after it is in that turn", (): void => {
  const { database, repository }: Store = emptyStore();
  const turn: RunningTurn = { owner: UNKNOWN, turnIndex: 1 };

  repository.save(
    aSection({
      turns: [aTurn({ owner: UNKNOWN })],
      calls: [aCall({ owner: UNKNOWN, turn })],
      messages: [aMessage({ turn })],
    }),
  );

  expect(contentsOf(database)).toMatchObject({
    session: [{ initial_prompt: null }],
    turn: [],
    api_call: [{ turn_index: null }],
    message: [{ turn_index: null }],
  });
});

function rowsAfterSaving(table: Table, sections: TranscriptSection[]): Row[] {
  const { database, repository }: Store = emptyStore();
  for (const section of sections) {
    repository.save(section);
  }

  return ownedRowsOf(database, table);
}
