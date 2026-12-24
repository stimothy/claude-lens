import { expect, test } from "vitest";

import { readRow } from "../read-row";
import { derivedFromRow, MadeUpRow, rowLine, SESSION_ID } from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a session says which sessions it derives from, and how", (): void => {
  const row: MadeUpRow = derivedFromRow({
    sessions: [
      { id: SESSION_ID, type: "claude_code_session", via: "compact" },
      { id: "session-7", type: "made_up_session", via: "copy" },
    ],
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({
    outcome: "fact",
    fact: {
      kind: "derivedFrom",
      sessionId: SESSION_ID,
      sessions: [
        { id: SESSION_ID, type: "claude_code_session", via: "compact" },
        { id: "session-7", type: "made_up_session", via: "copy" },
      ],
    },
    context: null,
    unknownParts: [],
  });
});

test.each([
  ["no ID", { type: "made_up_session", via: "copy" }],
  ["an ID that is no text", { id: 7 }],
  ["an ID that looks like none", { id: "SECRET session" }],
  ["a text in its place", "SECRET"],
])("an entry with %s is reported and left out, and the others are read", (_reason: string, entry: unknown): void => {
  const row: MadeUpRow = derivedFromRow({ sessions: [entry, { id: "session-7", type: "a", via: "b" }] });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { sessions: [{ id: "session-7" }] }, unknownParts: ["sessions[].id"] });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test.each([
  ["missing", undefined, null],
  ["no text", 7, null],
  ["no name", "SECRET name", "<withheld>"],
])(
  "a type and a way of deriving that are %s are reported, and the session stays",
  (_reason: string, value: unknown, name: string | null): void => {
    const row: MadeUpRow = derivedFromRow({ sessions: [{ id: "session-7", type: value, via: value }] });

    const reading: RowReading = readRow(rowLine(row));

    expect(reading).toMatchObject({
      fact: { sessions: [{ id: "session-7", type: name, via: name }] },
      unknownParts: ["sessions[].type", "sessions[].via"],
    });
    expect(JSON.stringify(reading)).not.toContain("SECRET");
  },
);

test("unknown fields of the row and of its entries are reported by their path", (): void => {
  const row: MadeUpRow = derivedFromRow({
    sessions: [{ id: "session-7", type: "a", via: "b", crust: 1 }],
    ovenLight: "on",
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["sessions[].crust", "ovenLight"] });
});

test.each([undefined, 7])("the row is refused when its session and its list are %s", (value: unknown): void => {
  const line: string = rowLine(derivedFromRow({ sessionId: value, sessions: value }));

  expect((): RowReading => readRow(line)).toThrow(new UnreadableRowError("derived-from", ["sessionId", "sessions"]));
});
