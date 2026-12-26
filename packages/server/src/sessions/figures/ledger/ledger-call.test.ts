import { expect, test } from "vitest";

import { LedgerCall, ledgerCallOf } from "./ledger-call";
import { aRecordedCall, CATALOG } from "./recorded-call.test-helper";

test("a call in a ledger has the key of the agent that made it", (): void => {
  const call: LedgerCall = ledgerCallOf(7, aRecordedCall(), CATALOG);

  expect(call.agentKey).toBe(7);
});
