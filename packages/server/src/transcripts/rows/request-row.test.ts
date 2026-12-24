import { expect, test } from "vitest";

import { readRow } from "./read-row";
import { AGENT_ID, MadeUpRow, requestRow, rowLine, SESSION_ID } from "./row-builders.test-helper";
import { RowReading } from "./row-reading";
import { UnreadableRowError } from "./unreadable-row-error";

test("the row of a request says who asked which model and when", (): void => {
  const row: MadeUpRow = requestRow({
    id: "request-7",
    agentId: AGENT_ID,
    account: undefined,
    timestamp: "2026-01-15T10:30:00.250Z",
    querySource: "agent:custom:baker",
    params: { model: "claude-example-7" },
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({
    outcome: "fact",
    fact: {
      kind: "request",
      requestId: "request-7",
      sessionId: SESSION_ID,
      agentId: AGENT_ID,
      account: undefined,
      time: new Date("2026-01-15T10:30:00.250Z"),
      model: "claude-example-7",
      source: "agent:custom:baker",
    },
    context: null,
    unknownParts: [],
  });
});

test("a request of the main conversation has no agent, and an unknown field of its row is reported", (): void => {
  const row: MadeUpRow = requestRow({ ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { agentId: null }, unknownParts: ["ovenLight"] });
});

test("a request is refused when it names no model", (): void => {
  const line: string = rowLine(requestRow({ params: {} }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("api-request", ["params.model"]));
});
