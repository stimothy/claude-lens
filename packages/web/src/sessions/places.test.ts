import { matchPath } from "react-router";
import { expect, test } from "vitest";

import { addressOfSession, hasOwnAddress } from "./places";

test.each([
  [".", false],
  ["..", false],
  ["...", true],
  [".a", true],
  ["a/..", true],
  ["%2E%2E", true],
  ["3f9c2a71-0000-4000-8000-000000000001", true],
])(
  "that the session %j has an address of its own is %j, as the browser reads it",
  (id: string, isSo: boolean): void => {
    const { pathname }: URL = new URL(addressOfSession(id), "http://made-up");

    expect(hasOwnAddress(id)).toBe(isSo);
    expect(matchPath("/sessions/:id", pathname) !== null).toBe(isSo);
  },
);
