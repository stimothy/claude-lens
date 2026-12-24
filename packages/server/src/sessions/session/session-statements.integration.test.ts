import { expect, test } from "vitest";

import { emptyStore, Row, rowsOf, Store, Table } from "../history.test-helper";
import { TranscriptSection } from "../transcript-section";
import { aCostTotal, aModelCost, anOrigin, aSection, aTitle, aWorktree } from "../transcript-section.test-helper";
import { CostTotal, ModelCost } from "./session-facts";

const TOKENS_OF_FIVE: Partial<ModelCost> = {
  tokens: { uncachedInput: 5, output: 5, fiveMinuteCacheWrite: 5, oneHourCacheWrite: 5, cacheRead: 5 },
};
const TOKENS_OF_SEVEN: Partial<ModelCost> = {
  tokens: { uncachedInput: 7, output: 7, fiveMinuteCacheWrite: 7, oneHourCacheWrite: 7, cacheRead: 7 },
};

const SMALLER: CostTotal = costOf(5, false, 5, TOKENS_OF_FIVE);
const WITHOUT_OPTIONAL_FIGURES: CostTotal = costOf(6, null, null, TOKENS_OF_FIVE);
const GREATER: CostTotal = costOf(7, true, 7, TOKENS_OF_SEVEN);

test("a session keeps each of its worktrees once, with a branch that was named before", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ worktrees: [aWorktree(), aWorktree({ path: "/made-up/sink", name: "sink" })] }));

  repository.save(
    aSection({ worktrees: [aWorktree({ name: "stove", branch: null, folderBeforeEntering: "/made-up/kitchen" })] }),
  );
  repository.save(aSection({ worktrees: [aWorktree({ path: "/made-up/sink", name: "sink", branch: "tap" })] }));

  expect(rowsOf(database, "session_worktree")).toEqual([
    expect.objectContaining({ name: "stove", branch: "worktree-oven", folder_before_entering: "/made-up/kitchen" }),
    expect.objectContaining({ name: "sink", branch: "tap" }),
  ]);
});

test.each<[string, Partial<TranscriptSection>[], (string | null)[]]>([
  ["the last one in the file", [titled("Cakes", 1), titled("Loaves", 2)], ["Loaves"]],
  ["the last one in the file, when it is saved first", [titled("Loaves", 2), titled("Cakes", 1)], ["Loaves"]],
  [
    "the last one in the file, when one between comes last",
    [titled("Cakes", 1), titled("Loaves", 3), titled("Pies", 2)],
    ["Loaves"],
  ],
  ["the same row, read better", [titled("Cakes", 1), titled("Buns", 1)], ["Buns"]],
  ["none, once the reader holds it back", [titled("Cakes", 1), titled(null, 1)], [null]],
  [
    "one of each source",
    [titled("Cakes", 2), { titles: [aTitle({ source: "generated", title: "Baking", position: 1 })] }],
    ["Cakes", "Baking"],
  ],
])(
  "the title of a session is %s",
  (_case: string, sections: Partial<TranscriptSection>[], expected: (string | null)[]): void => {
    const rows: Row[] = rowsAfterSaving("session_title", sections);

    expect(rows.map((row: Row): unknown => row.title)).toEqual(expected);
  },
);

test.each<[string, Partial<TranscriptSection>[], Row]>([
  ["the last row of the file", [derived("compact", 1), derived("branch", 2)], { via: "branch", position: 2 }],
  ["the last row, saved first", [derived("branch", 2), derived("compact", 1)], { via: "branch", position: 2 }],
  ["the same row, read better", [derived("compact", 1), derived(null, 1)], { via: null, type: null, position: 1 }],
])(
  "how a session derives from another is told by %s",
  (_case: string, sections: Partial<TranscriptSection>[], expected: Row): void => {
    const rows: Row[] = rowsAfterSaving("session_origin", sections);

    expect(rows).toEqual([expect.objectContaining({ origin_claude_session_id: "session-0", ...expected })]);
  },
);

test("a session keeps every session that it derives from, itself included", (): void => {
  const rows: Row[] = rowsAfterSaving("session_origin", [
    { origins: [anOrigin(), anOrigin({ originSessionId: "session-1" })] },
  ]);

  expect(rows.map((row: Row): unknown => row.origin_claude_session_id)).toEqual(["session-0", "session-1"]);
});

test.each<[string, CostTotal[]]>([
  ["smaller, missing, greater", [SMALLER, WITHOUT_OPTIONAL_FIGURES, GREATER]],
  ["smaller, greater, missing", [SMALLER, GREATER, WITHOUT_OPTIONAL_FIGURES]],
  ["missing, smaller, greater", [WITHOUT_OPTIONAL_FIGURES, SMALLER, GREATER]],
  ["missing, greater, smaller", [WITHOUT_OPTIONAL_FIGURES, GREATER, SMALLER]],
  ["greater, smaller, missing", [GREATER, SMALLER, WITHOUT_OPTIONAL_FIGURES]],
  ["greater, missing, smaller", [GREATER, WITHOUT_OPTIONAL_FIGURES, SMALLER]],
])(
  "a cost total keeps the greatest of each figure, saved in the order %s",
  (_case: string, totals: CostTotal[]): void => {
    const { database, repository }: Store = emptyStore();

    for (const total of totals) {
      repository.save(aSection({ costTotals: [total] }));
    }

    expect(rowsOf(database, "cost_total")).toEqual([
      { session_id: 1, counted_since: 900, cost_in_dollars: 7, is_cost_incomplete: 1 },
    ]);
    expect(rowsOf(database, "model_cost")).toEqual([
      {
        session_id: 1,
        counted_since: 900,
        model: "claude-example-1",
        uncached_input_tokens: 7,
        output_tokens: 7,
        five_minute_cache_write_tokens: 7,
        one_hour_cache_write_tokens: 7,
        cache_read_tokens: 7,
        thinking_tokens: 7,
        web_searches: 7,
        cost_in_dollars: 7,
      },
    ]);
  },
);

test("a figure that no total has stays unknown", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ costTotals: [WITHOUT_OPTIONAL_FIGURES] }));

  repository.save(aSection({ costTotals: [WITHOUT_OPTIONAL_FIGURES] }));

  expect(rowsOf(database, "cost_total")).toEqual([expect.objectContaining({ is_cost_incomplete: null })]);
  expect(rowsOf(database, "model_cost")).toEqual([
    expect.objectContaining({ thinking_tokens: null, web_searches: null }),
  ]);
});

test("a total without a start is one total however often it is saved, and none with a start", (): void => {
  const withoutStart: Partial<TranscriptSection> = { costTotals: [aCostTotal({ countedSince: null })] };

  const rows: Row[] = rowsAfterSaving("cost_total", [withoutStart, withoutStart, { costTotals: [aCostTotal()] }]);

  expect(rows.map((row: Row): unknown => row.counted_since)).toEqual([-1, 900]);
});

test("the models of a total are kept apart, and one that a later total lacks stays", (): void => {
  const both: CostTotal = aCostTotal({ models: [aModelCost(), aModelCost({ model: "claude-example-2" })] });

  const rows: Row[] = rowsAfterSaving("model_cost", [{ costTotals: [both] }, { costTotals: [aCostTotal()] }]);

  expect(rows.map((row: Row): unknown => row.model)).toEqual(["claude-example-1", "claude-example-2"]);
});

test("a fact about a session belongs to the session that its row names, and not to that of its file", (): void => {
  const sessionId = "session-0";
  const { database, repository }: Store = emptyStore();

  repository.save(
    aSection({
      mainAgentTypes: [{ sessionId, agentType: "baker", position: 1 }],
      worktrees: [aWorktree({ sessionId })],
      titles: [aTitle({ sessionId })],
      origins: [anOrigin({ sessionId })],
      costTotals: [aCostTotal({ sessionId })],
    }),
  );

  const [original, copy]: Row[] = rowsOf(database, "session").sort((one: Row): number =>
    one.claude_session_id === sessionId ? -1 : 1,
  );
  expect(copy).toMatchObject({ claude_session_id: "session-1" });
  for (const table of ["session_worktree", "session_title", "session_origin", "cost_total", "model_cost"] as const) {
    expect(rowsOf(database, table)).toEqual([expect.objectContaining({ session_id: original?.id })]);
  }
  expect(rowsOf(database, "agent")).toEqual([
    expect.objectContaining({ session_id: original?.id, agent_type: "baker" }),
    expect.objectContaining({ session_id: copy?.id, agent_type: null }),
  ]);
});

function rowsAfterSaving(table: Table, sections: Partial<TranscriptSection>[]): Row[] {
  const { database, repository }: Store = emptyStore();
  for (const section of sections) {
    repository.save(aSection(section));
  }

  return rowsOf(database, table);
}

function titled(title: string | null, position: number): Partial<TranscriptSection> {
  return { titles: [aTitle({ title, position })] };
}

function derived(via: string | null, position: number): Partial<TranscriptSection> {
  return { origins: [anOrigin({ via, type: via === null ? null : "claude_code_session", position })] };
}

function costOf(
  costInDollars: number,
  isCostIncomplete: boolean | null,
  optionalFigure: number | null,
  changes: Partial<ModelCost>,
): CostTotal {
  const model: ModelCost = aModelCost({
    costInDollars,
    thinkingTokens: optionalFigure,
    webSearches: optionalFigure,
    ...changes,
  });

  return aCostTotal({ costInDollars, isCostIncomplete, models: [model] });
}
