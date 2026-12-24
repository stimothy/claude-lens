import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { AGENT_ID, MadeUpRow, requestRow, rowLine, SESSION_ID } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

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

test("the field that only some requests have is known", (): void => {
  const row: MadeUpRow = requestRow({ base: "made up" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
});

test("a request is refused when it does not say what it is, who sent it, when, or to which model", (): void => {
  const line: string = rowLine(
    requestRow({ id: undefined, sessionId: undefined, timestamp: undefined, querySource: undefined, params: {} }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("api-request", ["id", "sessionId", "timestamp", "querySource", "params.model"]),
  );
});

test("a request is refused when any of its fields is malformed", (): void => {
  const line: string = rowLine(
    requestRow({ id: 7, sessionId: 7, agentId: 7, timestamp: 7, querySource: 7, params: { model: 7 } }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("api-request", ["id", "sessionId", "agentId", "timestamp", "querySource", "params.model"]),
  );
});
