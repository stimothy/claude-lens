import { expect, test } from "vitest";

import { disclosureOf, ErrorDisclosure } from "../../disclosure";
import { HistoryRefusalError, HistoryUnavailableError } from "../../sessions";
import { ProgressMismatchError } from "../sections/progress-mismatch-error";
import { failureFrom, IngestionFailure } from "./ingestion-failure";

const TIME = new Date(1000);
const discloseError: ErrorDisclosure = disclosureOf([
  HistoryRefusalError,
  HistoryUnavailableError,
  ProgressMismatchError,
]);

test.each<[string, unknown, Omit<IngestionFailure, "time">]>([
  [
    "a history that is unavailable",
    new HistoryUnavailableError("database is locked", "5"),
    {
      errorClass: "HistoryUnavailableError",
      code: "5",
      message: "The history cannot be reached: database is locked.",
    },
  ],
  [
    "a section that the history refuses",
    new HistoryRefusalError("constraint failed", "1299"),
    {
      errorClass: "HistoryRefusalError",
      code: "1299",
      message: "The history refuses what was to be saved: constraint failed.",
    },
  ],
  [
    "lines that do not fit the history",
    new ProgressMismatchError(20, 10),
    {
      errorClass: "ProgressMismatchError",
      code: null,
      message: "The history has read the file up to byte 20, but the new lines begin at byte 10.",
    },
  ],
])("the failure of %s is told with its message", (_case: string, error: unknown, expected: object): void => {
  const failure: IngestionFailure = failureFrom(discloseError(error), TIME);

  expect(failure).toStrictEqual({ ...expected, time: TIME });
});

test("the failure of a mistake in the code is told without its message, which could quote a session", (): void => {
  const failure: IngestionFailure = failureFrom(discloseError(new TypeError("SECRET")), TIME);

  expect(failure).toStrictEqual({ errorClass: "TypeError", code: null, message: null, time: TIME });
});
