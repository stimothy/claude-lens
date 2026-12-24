import { expect, test } from "vitest";

import { ReadingProgress } from "./reading-progress";
import { SessionService } from "./session-service";
import { AgentFile } from "./session/agent-start";
import { TranscriptSection } from "./transcript-section";
import { aFullSection, anAgentFile, aProgress } from "./transcript-section.test-helper";

const PROGRESS: ReadingProgress = aProgress({ readerVersion: 3 });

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

test("what is saved reaches the history as it is", (): void => {
  const saved: (AgentFile[] | TranscriptSection)[] = [];
  const service: SessionService = new SessionService({
    save: (section: TranscriptSection): void => {
      saved.push(section);
    },
    saveAgentFiles: (files: AgentFile[]): void => {
      saved.push(files);
    },
    progressOf: (): ReadingProgress | null => null,
  });

  service.save(aFullSection());
  service.saveAgentFiles([anAgentFile()]);

  expect(saved).toEqual([aFullSection(), [anAgentFile()]]);
});

function serviceWithProgress(progress: ReadingProgress | null): SessionService {
  const refuse = (): void => {
    throw new Error("Finding the progress must save nothing.");
  };

  return new SessionService({
    save: refuse,
    saveAgentFiles: refuse,
    progressOf: (): ReadingProgress | null => progress,
  });
}
