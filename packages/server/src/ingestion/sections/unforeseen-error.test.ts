import { expect, test, vi } from "vitest";

import { aStep, onlySectionFrom } from "./made-up-step.test-helper";

vi.mock("../../transcripts", async (importOriginal: () => Promise<object>): Promise<object> => ({
  ...(await importOriginal()),
  readRow: (): never => {
    throw new TypeError("The reader has a mistake.");
  },
}));

test("a mistake in the reader does not pass for a row that cannot be read", (): void => {
  expect((): unknown => onlySectionFrom(aStep(["{}"]), null)).toThrow(new TypeError("The reader has a mistake."));
});
