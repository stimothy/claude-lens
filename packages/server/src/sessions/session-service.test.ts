import { expect, test } from "vitest";

import { ReadingProgress } from "./reading-progress";
import { SessionService } from "./session-service";

const PROGRESS: ReadingProgress = {
  fileId: "41",
  path: "/made-up/session.jsonl",
  offset: 900,
  precedingHash: "made-up-hash",
  insideSkippedLine: false,
  readerVersion: 3,
  runningTurnIndex: 2,
};

test.each([
  ["goes on after the same reader", 3, PROGRESS],
  ["goes on after a newer reader", 2, PROGRESS],
  ["starts over after an older reader", 4, null],
])("the reading of a file %s", (_case: string, readerVersion: number, expected: ReadingProgress | null): void => {
  const service: SessionService = serviceWithProgress(PROGRESS);

  const progress: ReadingProgress | null = service.resumeFrom("41", readerVersion);

  expect(progress).toEqual(expected);
});

test("the reading of a file that was never read starts at its beginning", (): void => {
  const service: SessionService = serviceWithProgress(null);

  const progress: ReadingProgress | null = service.resumeFrom("41", 1);

  expect(progress).toBeNull();
});

function serviceWithProgress(progress: ReadingProgress | null): SessionService {
  return new SessionService({
    save: (): void => {
      throw new Error("Finding the progress must save nothing.");
    },
    progressOf: (): ReadingProgress | null => progress,
  });
}
