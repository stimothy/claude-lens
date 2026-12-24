import { expect, test } from "vitest";

import { UnreadableRowError } from "./unreadable-row-error";

test("the error says what kind of row it was and which fields could not be read", (): void => {
  const error = new UnreadableRowError("assistant", ["uuid", "message.id"]);

  expect(String(error)).toBe("UnreadableRowError: The row of type assistant cannot be read: uuid, message.id.");
  expect(error).toMatchObject({ rowType: "assistant", fields: ["uuid", "message.id"] });
});

test("the error of a line that is no row says so", (): void => {
  const error = new UnreadableRowError(null, []);

  expect(String(error)).toBe("UnreadableRowError: The row is not a JSON object with a type.");
});
