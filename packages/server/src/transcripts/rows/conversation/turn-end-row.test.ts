import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { MadeUpRow, rowLine, turnDurationRow } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("the end of a turn says when it was and how long the turn took", (): void => {
  const row: MadeUpRow = turnDurationRow({
    durationMs: 65000,
    pendingBackgroundAgentCount: 2,
    timestamp: "2026-01-15T10:30:00.250Z",
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "turnEnd",
    time: new Date("2026-01-15T10:30:00.250Z"),
    durationInMilliseconds: 65000,
  });
});

test("the end of a turn without its duration is read, and unknown and missing fields are reported", (): void => {
  const row: MadeUpRow = turnDurationRow({ durationMs: undefined, ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { kind: "turnEnd", durationInMilliseconds: null },
    unknownParts: ["durationMs", "ovenLight"],
  });
});

test("the end of a turn is refused when its duration is malformed", (): void => {
  const line: string = rowLine(turnDurationRow({ durationMs: -1 }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("system/turn_duration", ["durationMs"]));
});
