import { expect, test } from "vitest";

import { ApiCall } from "../../calls/api-call";
import { HistoryUnavailableError } from "../../history-unavailable-error";
import { emptyStore, Store } from "../../history.test-helper";
import { aCall, aSection, agentOf, mainOf, unknownOf } from "../../transcript-section.test-helper";
import { CallPosition, CallSlice } from "./call-repository";
import { DatabaseCallRepository } from "./database-call-repository";
import { RecordedCall } from "./recorded-call";
import { FIND_CALLS, FIND_SPAN } from "./slice-statements";

test("a call comes back with everything that its figures need", (): void => {
  const store: Store = storeWith([aCall()]);

  const { calls, next }: CallSlice = new DatabaseCallRepository(store.database).sliceOf("session-1", null, null);

  expect(calls).toStrictEqual([
    {
      time: new Date(4000),
      model: "claude-example-1",
      tokens: { uncachedInput: 11, output: 12, fiveMinuteCacheWrite: 13, oneHourCacheWrite: 14, cacheRead: 15 },
      speed: "standard",
      processingPlace: "global",
      serviceTier: "priority",
      webSearches: 2,
      isInDoubt: true,
    },
  ]);
  expect(next).toBeNull();
});

test("what a transcript does not say of a call is missing, and nothing is in doubt then", (): void => {
  const missing: Partial<ApiCall> = { speed: null, processingPlace: null, serviceTier: null, webSearches: null };
  const store: Store = storeWith([aCall({ ...missing, unknownUsageParts: [] })]);

  const { calls }: CallSlice = new DatabaseCallRepository(store.database).sliceOf("session-1", null, null);

  expect(calls).toMatchObject([{ ...missing, isInDoubt: false }]);
});

test.each([1, 2, 3, 6, 7])(
  "slices of %i give each call of a session once: of its main conversation, its agents and the unknown one",
  (size: number): void => {
    // Two calls of the same time stand next to each other, so that a slice also ends between them.
    const store: Store = storeWith([
      callNamed("a", { time: new Date(1000) }),
      callNamed("b", { time: new Date(1000) }),
      callNamed("c", { time: new Date(1000) }),
      callNamed("d", { owner: agentOf("session-1", "agent-1"), time: new Date(500) }),
      callNamed("e", { owner: agentOf("session-1", "agent-2"), time: new Date(1000) }),
      callNamed("f", { owner: unknownOf("session-1"), time: new Date(1000) }),
      callNamed("of-another", { owner: mainOf("session-2") }),
    ]);

    const slices: string[][] = slicesOf(new DatabaseCallRepository(store.database, size));

    expect(slices.flat().sort()).toEqual(["a", "b", "c", "d", "e", "f"]);
    expect(Math.max(...slices.map((slice: string[]): number => slice.length))).toBeLessThanOrEqual(size);
  },
);

test("a slice holds 2,000 calls", (): void => {
  const calls: ApiCall[] = Array.from({ length: 2001 }, (_: unknown, index: number): ApiCall =>
    callNamed(`call-${index}`),
  );
  const store: Store = storeWith(calls);

  const slices: string[][] = slicesOf(new DatabaseCallRepository(store.database));

  expect(slices.map((slice: string[]): number => slice.length)).toEqual([2000, 1]);
});

test("calls after a moment are left out, and one of that moment is not", (): void => {
  const store: Store = storeWith([
    callNamed("before", { time: new Date(1000) }),
    callNamed("then", { time: new Date(2000) }),
    callNamed("after", { time: new Date(2001) }),
  ]);

  const { calls }: CallSlice = new DatabaseCallRepository(store.database).sliceOf("session-1", null, new Date(2000));

  expect(calls.map(({ model }: RecordedCall): string => model)).toEqual(["before", "then"]);
});

test("the span of a session reaches over all its agents", (): void => {
  const store: Store = storeWith([
    callNamed("a", { time: new Date(2000) }),
    callNamed("b", { owner: agentOf("session-1", "agent-1"), time: new Date(3000) }),
    callNamed("c", { owner: agentOf("session-1", "agent-2"), time: new Date(1000) }),
    callNamed("of-another", { owner: mainOf("session-2"), time: new Date(1) }),
  ]);
  const repository = new DatabaseCallRepository(store.database);

  expect(repository.spanOf("session-1")).toEqual({ first: new Date(1000), last: new Date(3000) });
  expect(repository.spanOf("session-3")).toBeNull();
});

test("a history that cannot be reached is told as such", (): void => {
  const store: Store = emptyStore();
  const repository = new DatabaseCallRepository(store.database);
  store.database.exec("DROP TABLE api_call");
  store.database.exec("DROP TABLE agent");

  expect((): unknown => repository.sliceOf("session-1", null, null)).toThrow(HistoryUnavailableError);
  expect((): unknown => repository.spanOf("session-1")).toThrow(HistoryUnavailableError);
});

test.each([
  ["the next calls", FIND_CALLS],
  ["the span", FIND_SPAN],
])("the index gives %s without a scan of the calls and without a sort", (_case: string, sql: string): void => {
  const { database }: Store = emptyStore();

  const plan: string = database
    .prepare(`EXPLAIN QUERY PLAN ${sql}`)
    .all({})
    .map(({ detail }: Record<string, unknown>): string => String(detail))
    .join("\n");

  expect(plan).toContain("api_call_by_agent_and_time");
  expect(plan).not.toMatch(/SCAN|TEMP B-TREE/);
});

/** The names of the calls stand in place of their models, slice by slice. */
function slicesOf(repository: DatabaseCallRepository): string[][] {
  const slices: string[][] = [];
  let position: CallPosition | null = null;
  do {
    const { calls, next }: CallSlice = repository.sliceOf("session-1", position, null);
    slices.push(calls.map(({ model }: RecordedCall): string => model));
    position = next;
  } while (position !== null);

  return slices;
}

function callNamed(name: string, changes: Partial<ApiCall> = {}): ApiCall {
  return aCall({ messageId: name, model: name, turn: null, ...changes });
}

function storeWith(calls: ApiCall[]): Store {
  const store: Store = emptyStore();
  store.repository.save(aSection({ calls: calls.map((call: ApiCall): ApiCall => ({ ...call, turn: null })) }));

  return store;
}
