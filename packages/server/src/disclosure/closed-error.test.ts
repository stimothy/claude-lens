import { expect, test } from "vitest";

import { ClosedError, disclosureOf, textOfError } from "./closed-error";

const FRAME_OF_THIS_FILE = /^(?:\S+ \()?(?:file:\/\/)?\/.*closed-error\.test\.ts:\d+:\d+\)?$/;

class QuietError extends Error {}

class LoudError extends Error {}

test("the message of an error is shown only when its class is known to quote nothing of a session", (): void => {
  const quiet: ClosedError = discloseError(new QuietError("The port is taken."));
  const loud: ClosedError = discloseError(new LoudError("SECRET"));

  expect(quiet).toMatchObject({ errorClass: "QuietError", message: "The port is taken." });
  expect(loud).toMatchObject({ errorClass: "LoudError", message: null });
});

test.each<[string, unknown, string]>([
  ["an error that was given another name", Object.assign(new RangeError("SECRET"), { name: "SECRET" }), "RangeError"],
  ["an error of a class without a name", new (class extends Error {})("SECRET"), "<withheld>"],
  ["a text", "SECRET", "string"],
  ["an object", { message: "SECRET", stack: "SECRET", code: "SECRET" }, "object"],
  ["nothing", undefined, "undefined"],
])(
  "of %s that was thrown, only the class or the type is told",
  (_case: string, thrown: unknown, name: string): void => {
    const closed: ClosedError = discloseError(thrown);

    expect(closed).toMatchObject({ errorClass: name, code: null, message: null, causes: [] });
    expect(textOfError(closed)).not.toContain("SECRET");
  },
);

test.each<[string, unknown, string | null]>([
  ["a short name", "ENOSPC", "ENOSPC"],
  ["a sentence", "SECRET of the bakery", "<withheld>"],
  ["no text", ["SECRET"], null],
])("a code that is %s is told as %s", (_case: string, code: unknown, expected: string | null): void => {
  const closed: ClosedError = discloseError(Object.assign(new Error("SECRET"), { code }));

  expect(closed.code).toBe(expected);
});

test("an error of SQLite is told with its number and the fixed words for it", (): void => {
  const failure: object = { code: "ERR_SQLITE_ERROR", errcode: 1299, errstr: "constraint failed" };

  const closed: ClosedError = discloseError(Object.assign(new Error("SECRET"), failure));

  expect(closed.sqlite).toEqual({ number: 1299, words: "constraint failed" });
});

test.each<[string, object]>([
  ["of another origin", { code: "OTHER", errcode: 1, errstr: "SECRET" }],
  ["without a number", { code: "ERR_SQLITE_ERROR", errcode: "SECRET", errstr: "SECRET" }],
  ["without words", { code: "ERR_SQLITE_ERROR", errcode: 1, errstr: ["SECRET"] }],
])("the words of an error %s are not taken for those of SQLite", (_case: string, failure: object): void => {
  const closed: ClosedError = discloseError(Object.assign(new Error("SECRET"), failure));

  expect(closed.sqlite).toBeNull();
});

test.each<[string, Error]>([
  ["one line", new Error("SECRET")],
  ["no message", new Error()],
  ["lines that look like frames", new Error("SECRET\n    at SECRET (/SECRET.ts:1:1)")],
  ["the code in its name", Object.assign(new Error("SECRET"), { stack: stackWithCode("SECRET") })],
])("the places of an error with %s are told without its message", (_case: string, error: Error): void => {
  const { frames }: ClosedError = discloseError(error);

  expect(frames[0]).toMatch(FRAME_OF_THIS_FILE);
  expect(frames.join("\n")).not.toContain("SECRET");
});

test.each<[string, string]>([
  ["at bake (/work/oven.ts:3:7)", "bake (/work/oven.ts:3:7)"],
  ["at async Oven.bake (file:///work/oven.ts:3:7)", "Oven.bake (file:///work/oven.ts:3:7)"],
  ["at new Oven (C:\\work\\oven.ts:3:7)", "Oven (C:\\work\\oven.ts:3:7)"],
  ["at node:internal/main:3:7", "node:internal/main:3:7"],
  ["at /work of (ada)/oven.ts:3:7", "/work of (ada)/oven.ts:3:7"],
  ["at JSON.parse (<anonymous>)", "JSON.parse (<anonymous>)"],
  ["at async Promise.all (index 1)", "Promise.all (index 1)"],
  ["at Object.the key is 7 (/work/oven.ts:3:7)", "<withheld> (/work/oven.ts:3:7)"],
  ["the key is 7", "<withheld>"],
  ["at the key is 7", "<withheld>"],
])("the frame %s is told as %s", (frame: string, expected: string): void => {
  const error: Error = Object.assign(new Error("SECRET"), { stack: `Error: SECRET\n    ${frame}` });

  const { frames }: ClosedError = discloseError(error);

  expect(frames).toEqual([expected]);
});

test.each<[string, string, string]>([
  ["another message than the error", "new", "Error: SECRET\n    at bake (/work/oven.ts:3:7)"],
  ["more than the message", "SECRET", "Error: SECRET and more\n    at bake (/work/oven.ts:3:7)"],
  ["something before the name", "SECRET", "SECRET\nError: SECRET\n    at bake (/work/oven.ts:3:7)"],
  ["a message where the error has none", "", "Error: SECRET\n    at bake (/work/oven.ts:3:7)"],
])("a stack that holds %s is held back as a whole", (_case: string, message: string, stack: string): void => {
  const { frames }: ClosedError = discloseError(Object.assign(new Error(message), { stack }));

  expect(frames).toEqual(["<withheld>"]);
});

test("an error without a stack has no frames", (): void => {
  const { frames }: ClosedError = discloseError(Object.assign(new Error("SECRET"), { stack: undefined }));

  expect(frames).toEqual([]);
});

test("every cause is closed by its own class, also below an error whose message is shown", (): void => {
  const error = new QuietError("The settings are wrong.", {
    cause: new LoudError("SECRET", { cause: new QuietError("The disk is full.") }),
  });

  const { message, causes }: ClosedError = discloseError(error);

  expect(message).toBe("The settings are wrong.");
  expect(causes).toMatchObject([
    { errorClass: "LoudError", message: null },
    { errorClass: "QuietError", message: "The disk is full." },
  ]);
});

test("three causes are told, and that there are more", (): void => {
  const three: ClosedError = discloseError(errorWithCauses(3));
  const four: ClosedError = discloseError(errorWithCauses(4));

  expect(three.causes).toHaveLength(3);
  expect(three.hasMoreCauses).toBe(false);
  expect(four.causes).toHaveLength(3);
  expect(four.hasMoreCauses).toBe(true);
});

test("causes that form a circle have an end", (): void => {
  const error = new Error("SECRET");
  error.cause = error;

  expect(discloseError(error).hasMoreCauses).toBe(true);
});

test("the text of an error holds what may be shown and a mark for what is held back", (): void => {
  const failure: object = {
    code: "ERR_SQLITE_ERROR",
    errcode: 1,
    errstr: "SQL logic error",
    stack: "Error: SECRET\n    at bake (/work/oven.ts:3:7)",
  };
  const error: Error = Object.assign(
    new QuietError("The oven is cold.", { cause: Object.assign(new Error("SECRET"), failure) }),
    {
      stack: "Error: The oven is cold.\n    at /work/oven.ts:9:1",
    },
  );

  const text: string = textOfError(discloseError(error));

  expect(text).toBe(
    [
      "QuietError: The oven is cold.",
      "    at /work/oven.ts:9:1",
      "Caused by Error (code ERR_SQLITE_ERROR, SQLite 1: SQL logic error): <withheld>",
      "    at bake (/work/oven.ts:3:7)",
    ].join("\n"),
  );
});

test("the text of an error says that causes are left out", (): void => {
  const text: string = textOfError(discloseError(errorWithCauses(4)));

  expect(text.endsWith("\nCaused by more errors, which are not shown.")).toBe(true);
});

function discloseError(error: unknown): ClosedError {
  return disclosureOf([QuietError])(error);
}

function errorWithCauses(count: number): Error {
  return count === 0 ? new Error("SECRET") : new Error("SECRET", { cause: errorWithCauses(count - 1) });
}

/** The stack of an error of Node.js itself, which holds its code beside its name. */
function stackWithCode(message: string): string {
  return (new Error(message).stack ?? "").replace("Error:", "TypeError [ERR_INVALID_ARG_TYPE]:");
}
