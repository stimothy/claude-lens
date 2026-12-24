import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { MadeUpRow, mainAgentRow, rowLine, SESSION_ID } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a session says as which type of agent its main conversation runs", (): void => {
  const row: MadeUpRow = mainAgentRow({ agentSetting: "bakery:baker" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({
    outcome: "fact",
    fact: { kind: "mainAgent", sessionId: SESSION_ID, agentType: "bakery:baker" },
    context: null,
    unknownParts: [],
  });
});

test("a type of agent that looks like no name is withheld and reported, and so is an unknown field", (): void => {
  const row: MadeUpRow = mainAgentRow({ agentSetting: "SECRET type", ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { agentType: "<withheld>" }, unknownParts: ["agentSetting", "ovenLight"] });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test.each([undefined, 7])("a main agent is refused when its session and its type are %s", (value: unknown): void => {
  const line: string = rowLine(mainAgentRow({ sessionId: value, agentSetting: value }));

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("agent-setting", ["sessionId", "agentSetting"]),
  );
});
