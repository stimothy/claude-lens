import { expect, test } from "vitest";

import { ERROR_ANSWER } from "./error-answer-schema";
import { ErrorAnswer, ErrorCode } from "@claude-lens/contract";

test.each<ErrorCode>([
  "history-unavailable",
  "internal-error",
  "json-only",
  "not-found",
  "stopping",
  "too-large",
  "too-many-streams",
])("the reason %s passes", (error: ErrorCode): void => {
  const checked: ErrorAnswer = ERROR_ANSWER.parse({ error });

  expect(checked).toEqual({ error });
});
