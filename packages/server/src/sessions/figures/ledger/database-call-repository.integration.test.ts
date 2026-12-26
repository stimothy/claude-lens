import { expect, test } from "vitest";

import { ApiCall } from "../../calls/api-call";
import { HistoryUnavailableError } from "../../history-unavailable-error";
import { emptyStore, Store } from "../../history.test-helper";
import { aCall, anAgentFile, aSection, agentOf, mainOf, unknownOf } from "../../transcript-section.test-helper";
import { CallPosition, CallSlice, Conversation, ConversationPart } from "./call-repository";
import { DatabaseCallRepository } from "./database-call-repository";
import { RecordedCall } from "./recorded-call";
import { FIND_CALLS } from "./slice-statements";

test("a call comes back with everything that its figures need", (): void => {
  const store: Store = storeWith([aCall()]);

  const { parts, next }: CallSlice = firstSliceOf(new DatabaseCallRepository(store.database));

  expect(callsIn(parts)).toStrictEqual([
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

  const { parts }: CallSlice = firstSliceOf(new DatabaseCallRepository(store.database));

  expect(callsIn(parts)).toMatchObject([{ ...missing, isInDoubt: false }]);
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

test("a slice says whose calls it holds, in the order of the conversations that were asked for and of time", (): void => {
  const repository = new DatabaseCallRepository(
    storeWith([
      callNamed("a", { time: new Date(3000) }),
      callNamed("b", { owner: agentOf("session-1", "agent-1"), time: new Date(2000) }),
      callNamed("c", { owner: agentOf("session-1", "agent-2"), time: new Date(1000) }),
      callNamed("d", { time: new Date(1000) }),
    ]).database,
  );
  const [main, , other]: number[] = agentKeysOf(repository);

  const { parts }: CallSlice = repository.sliceOf([main ?? 0, other ?? 0], null);

  expect(
    parts.map(({ agentKey, calls }: ConversationPart): [number, string[]] => [agentKey, calls.map(nameOf)]),
  ).toEqual([
    [main, ["d", "a"]],
    [other, ["c"]],
  ]);
});

test("the conversations of a session are all its agents, those without calls included", (): void => {
  const store: Store = storeWith([
    callNamed("a"),
    callNamed("b", { owner: unknownOf("session-1") }),
    callNamed("of-another", { owner: mainOf("session-2") }),
  ]);
  store.repository.saveAgentFiles([anAgentFile()]);
  const repository = new DatabaseCallRepository(store.database);

  const conversations: Conversation[] = repository.conversationsOf("session-1");

  expect(conversations.map(({ agentId }: Conversation): string | null => agentId)).toEqual([
    null,
    "<unknown>",
    "agent-1",
  ]);
  expect(repository.conversationsOf("session-3")).toEqual([]);
});

test("a history that cannot be reached is told as such", (): void => {
  const store: Store = emptyStore();
  const repository = new DatabaseCallRepository(store.database);
  store.database.exec("DROP TABLE api_call");
  store.database.exec("DROP TABLE agent");

  expect((): unknown => repository.sliceOf([1], null)).toThrow(HistoryUnavailableError);
  expect((): unknown => repository.conversationsOf("session-1")).toThrow(HistoryUnavailableError);
});

test("the index gives the next calls without a scan of the calls and without a sort", (): void => {
  const { database }: Store = emptyStore();

  const plan: string = database
    .prepare(`EXPLAIN QUERY PLAN ${FIND_CALLS}`)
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
    const { parts, next }: CallSlice = repository.sliceOf(agentKeysOf(repository), position);
    slices.push(callsIn(parts).map(nameOf));
    position = next;
  } while (position !== null);

  return slices;
}

function firstSliceOf(repository: DatabaseCallRepository): CallSlice {
  return repository.sliceOf(agentKeysOf(repository), null);
}

function agentKeysOf(repository: DatabaseCallRepository): number[] {
  return repository.conversationsOf("session-1").map(({ agentKey }: Conversation): number => agentKey);
}

function callsIn(parts: ConversationPart[]): RecordedCall[] {
  return parts.flatMap(({ calls }: ConversationPart): RecordedCall[] => calls);
}

function nameOf({ model }: RecordedCall): string {
  return model;
}

function callNamed(name: string, changes: Partial<ApiCall> = {}): ApiCall {
  return aCall({ messageId: name, model: name, turn: null, ...changes });
}

function storeWith(calls: ApiCall[]): Store {
  const store: Store = emptyStore();
  store.repository.save(aSection({ calls: calls.map((call: ApiCall): ApiCall => ({ ...call, turn: null })) }));

  return store;
}
