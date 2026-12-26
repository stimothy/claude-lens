import { expect, test } from "vitest";

import { readRow } from "../read-row";
import {
  attachmentRow,
  fieldsNamed,
  forwardedPromptRow,
  MadeUpRow,
  queuedMessageRow,
  rowLine,
} from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a message that arrives while Claude works says from whom, and is no prompt", (): void => {
  const row: MadeUpRow = queuedMessageRow({ origin: { kind: "coordinator" } });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
  expect(reading).toHaveProperty("fact", { kind: "queuedMessage", origin: "coordinator" });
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

test("a prompt that was handed down to an agent is no message and does not say where it belongs", (): void => {
  const row: MadeUpRow = forwardedPromptRow();

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({ outcome: "noFact", rowType: "attachment", context: null, unknownParts: [] });
});

test("what a prompt that was handed down lacks of its surroundings is still reported", (): void => {
  const withoutBranch: MadeUpRow = { ...forwardedPromptRow(), gitBranch: undefined };
  const withoutTime: MadeUpRow = { ...forwardedPromptRow(), timestamp: undefined };

  const reading: RowReading = readRow(rowLine(withoutBranch));

  expect(reading).toMatchObject({ outcome: "noFact", unknownParts: ["gitBranch"] });
  expect((): RowReading => readRow(rowLine(withoutTime))).toThrow(new UnreadableRowError("attachment", ["timestamp"]));
});

test("a queued message that says it was not handed down is a message", (): void => {
  const row: MadeUpRow = queuedMessageRow({ forwardedIntent: null });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "queuedMessage" }, unknownParts: [] });
});
