import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { attachmentRow, fieldsNamed, MadeUpRow, queuedMessageRow, rowLine } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a message that arrives while Claude works says when and from whom, and is no prompt", (): void => {
  const row: MadeUpRow = {
    ...queuedMessageRow({ origin: { kind: "coordinator" } }),
    timestamp: "2026-01-15T10:30:00.250Z",
  };

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", {
    kind: "queuedMessage",
    time: new Date("2026-01-15T10:30:00.250Z"),
    origin: "coordinator",
  });
});

test.each([undefined, null])(
  "a queued message whose origin is %s is read, and the origin is reported as unknown",
  (origin: undefined | null): void => {
    const row: MadeUpRow = queuedMessageRow({ origin });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ fact: { origin: null }, unknownParts: ["attachment.origin"] });
  },
);

test("an origin of a queued message that looks like no name is withheld and reported", (): void => {
  const row: MadeUpRow = queuedMessageRow({ origin: { kind: "SECRET sender" } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { origin: "<withheld>" }, unknownParts: ["attachment.origin"] });
});

test("the fields that only some queued messages have are known, and others are reported by their path", (): void => {
  const some: MadeUpRow = fieldsNamed(
    "humanTurn",
    "isMeta",
    "reminderId",
    "reportPointer",
    "rowSource",
    "runId",
    "toolsUsedDelta",
    "usage",
  );
  const known: MadeUpRow = { ...queuedMessageRow(some), renderedInHumanTurn: true };
  const unknown: MadeUpRow = { ...queuedMessageRow({ crust: 1 }), ovenLight: "on" };

  const readings: RowReading[] = [readRow(rowLine(known)), readRow(rowLine(unknown))];

  expect(readings).toMatchObject([
    { outcome: "fact", unknownParts: [] },
    { outcome: "fact", unknownParts: ["attachment.crust", "ovenLight"] },
  ]);
});

test.each([
  ["is no object", "peer", "attachment.origin"],
  ["has no kind", {}, "attachment.origin.kind"],
])("a queued message whose origin %s is refused", (_reason: string, origin: unknown, field: string): void => {
  const line: string = rowLine(queuedMessageRow({ origin }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("attachment", [field]));
});

test.each([undefined, null, "queued_command", {}, { type: "date" }])(
  "an attachment that holds %o is no queued message",
  (attachment: unknown): void => {
    const row: MadeUpRow = attachmentRow({ attachment });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({ outcome: "noFact", rowType: "attachment" });
  },
);
