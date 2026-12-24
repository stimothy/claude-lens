import { expect, test } from "vitest";

import { reachHistory } from "./history-access";
import { HistoryRefusalError } from "./history-refusal-error";
import { HistoryUnavailableError } from "./history-unavailable-error";

interface FailureCase {
  error: Error;
  code: string;
  message: string;
}

test.each<FailureCase>([
  {
    error: sqliteError(5, "database is locked"),
    code: "5",
    message: "The history cannot be reached: database is locked.",
  },
  { error: sqliteError(522, "disk I/O error"), code: "522", message: "The history cannot be reached: disk I/O error." },
  { error: sqliteError(1, "SQL logic error"), code: "1", message: "The history cannot be reached: SQL logic error." },
  {
    error: errorWith({ code: "ERR_INVALID_STATE" }),
    code: "ERR_INVALID_STATE",
    message: "The history cannot be reached: the database is closed.",
  },
])("a failure of the database says that the history is unavailable: $message", (failure: FailureCase): void => {
  const thrown: unknown = errorOf(failure.error);

  expect(thrown).toBeInstanceOf(HistoryUnavailableError);
  expect(thrown).toMatchObject({ code: failure.code, message: failure.message, cause: failure.error });
  expect(String(thrown)).toBe(`HistoryUnavailableError: ${failure.message}`);
});

test.each<[string, Error, string, string]>([
  ["a value that is too big", sqliteError(18, "string or blob too big"), "18", "string or blob too big"],
  ["a broken constraint", sqliteError(1299, "constraint failed"), "1299", "constraint failed"],
  ["a value of the wrong type", sqliteError(20, "datatype mismatch"), "20", "datatype mismatch"],
])(
  "a refusal for %s is told apart, with its number and nothing of the value",
  (_case: string, error: Error, code: string, reason: string): void => {
    const thrown: unknown = errorOf(error);

    expect(thrown).toBeInstanceOf(HistoryRefusalError);
    expect(thrown).toMatchObject({
      code,
      message: `The history refuses what was to be saved: ${reason}.`,
      cause: error,
    });
    expect(String(thrown)).toBe(`HistoryRefusalError: The history refuses what was to be saved: ${reason}.`);
  },
);

test.each<[string, unknown]>([
  ["a value that cannot be bound", errorWith({ code: "ERR_INVALID_ARG_TYPE" })],
  ["a mistake in the code", new TypeError("SECRET")],
  ["an error whose number is a text", errorWith({ errcode: "5", errstr: "database is locked" })],
  ["an error without the words of SQLite", errorWith({ errcode: 5 })],
  ["a text that was thrown", "SECRET"],
])("what does not come from the database is passed on as it is: %s", (_case: string, error: unknown): void => {
  const thrown: unknown = errorOf(error);

  expect(thrown).toBe(error);
});

test("what the history answers is passed on", (): void => {
  const answer: number = reachHistory((): number => 7);

  expect(answer).toBe(7);
});

function errorOf(failure: unknown): unknown {
  try {
    reachHistory((): never => {
      throw failure;
    });
  } catch (error: unknown) {
    return error;
  }

  throw new Error("The work was expected to fail.");
}

/** Makes an error as `node:sqlite` throws it. Its message can quote what was to be saved. */
function sqliteError(errcode: number, errstr: string): Error {
  return errorWith({ code: "ERR_SQLITE_ERROR", errcode, errstr });
}

function errorWith(properties: Readonly<Record<string, unknown>>): Error {
  return Object.assign(new Error("SECRET"), properties);
}
