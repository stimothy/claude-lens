import { expect, test } from "vitest";

import { CallLedger, LedgerConversation, LedgerSpan } from "./call-ledger";
import { LedgerCall } from "./ledger-call";
import { aLedgerCall } from "./ledger-call.test-helper";

test("a ledger knows how many calls the session has made, and the first and the last of them", (): void => {
  const ledger = new CallLedger([conversationOf(1, 2000, 3000), conversationOf(2), conversationOf(3, 1000, 2500)]);

  const span: LedgerSpan | null = ledger.span;

  expect(ledger.callCount).toBe(4);
  expect(span).toEqual({ first: 1000, last: 3000 });
});

test("a session without calls has no first and no last one", (): void => {
  const ledger = new CallLedger([conversationOf(1)]);

  const span: LedgerSpan | null = ledger.span;

  expect(span).toBeNull();
});

test("the calls of all conversations stand in one order of time, and equal times in the order of the conversations", (): void => {
  const ledger = new CallLedger([conversationOf(1, 1000, 3000), conversationOf(2, 1000, 2000), conversationOf(3, 500)]);

  const calls: LedgerCall[] = ledger.inOrderOfTime();

  expect(calls.map(({ time, agentKey }: LedgerCall): [number, number] => [time, agentKey])).toEqual([
    [500, 3],
    [1000, 1],
    [1000, 2],
    [2000, 2],
    [3000, 1],
  ]);
});

function conversationOf(agentKey: number, ...times: number[]): LedgerConversation {
  return {
    agentKey,
    agentId: `agent-${agentKey}`,
    calls: times.map((time: number): LedgerCall => aLedgerCall({ agentKey, time })),
  };
}
