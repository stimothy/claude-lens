import { expect, test } from "vitest";

import { runProgram } from "./run-program.test-helper.mjs";

// The program starts here and not in a test, because a test has a time limit that a busy machine can exceed.
const [endless] = await Promise.allSettled([
  runProgram(["--eval", "setInterval(() => {}, 1000);"], { longestRunInSeconds: 0.1 }),
]);

test("a program that does not end is stopped and is not taken for one that failed", () => {
  expect(endless).toEqual({
    status: "rejected",
    reason: expect.objectContaining({ message: expect.stringContaining("did not end within 0.1 seconds") }),
  });
});
