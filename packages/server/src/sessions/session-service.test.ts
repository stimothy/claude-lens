import { expect, test } from "vitest";

import { SessionChange } from "./figures/remembering/session-changes";
import { StoredProgress } from "./reading-progress";
import { SessionService } from "./session-service";
import { savingService } from "./session-service.test-helper";
import { AgentFile } from "./session/agent-start";
import { TranscriptSection } from "./transcript-section";
import { aCall, aFullSection, anAgentFile, aProgress, aSection, mainOf } from "./transcript-section.test-helper";

const PROGRESS: StoredProgress = { ...aProgress({ readerVersion: 3 }), runningPrompt: null };

test.each([
  ["goes on after the same reader", 3, PROGRESS],
  ["goes on after a newer reader", 2, PROGRESS],
  ["starts over after an older reader", 4, null],
])("the reading of a file %s", (_case: string, readerVersion: number, expected: StoredProgress | null): void => {
  const service: SessionService = serviceWithProgress(PROGRESS);

  const progress: StoredProgress | null = service.resumeFrom("41", readerVersion);

  expect(progress).toEqual(expected);
});

test("the reading of a file that was never read starts at its beginning", (): void => {
  const service: SessionService = serviceWithProgress(null);

  const progress: StoredProgress | null = service.resumeFrom("41", 1);

  expect(progress).toBeNull();
});

test("what is saved reaches the history as it is", (): void => {
  const saved: (AgentFile[] | TranscriptSection)[] = [];
  const service: SessionService = savingService({
    save: (section: TranscriptSection): void => {
      saved.push(section);
    },
    saveAgentFiles: (files: AgentFile[]): void => {
      saved.push(files);
    },
    progressOf: (): StoredProgress | null => null,
  });

  service.save(aFullSection());
  service.saveAgentFiles([anAgentFile()]);

  expect(saved).toEqual([aFullSection(), [anAgentFile()]]);
});

test("each saving tells what it changed, so that nothing of that is remembered", (): void => {
  const changes: SessionChange[] = [];
  const service = new SessionService(
    { save: (): void => undefined, saveAgentFiles: (): void => undefined, progressOf: (): null => null },
    { noteChanges: (some: readonly SessionChange[]): number => changes.push(...some) },
  );

  service.save(aSection({ calls: [aCall({ owner: mainOf("session-2") })] }));
  service.saveAgentFiles([anAgentFile(), anAgentFile({ sessionId: "session-3" })]);

  expect(changes).toEqual([
    { sessionId: "session-1", agentIds: new Set() },
    { sessionId: "session-2", agentIds: new Set([null, "<unknown>"]) },
    { sessionId: "session-1", agentIds: new Set(["agent-1"]) },
    { sessionId: "session-3", agentIds: new Set(["agent-1"]) },
  ]);
});

function serviceWithProgress(progress: StoredProgress | null): SessionService {
  const refuse = (): void => {
    throw new Error("Finding the progress must save nothing.");
  };

  return savingService({
    save: refuse,
    saveAgentFiles: refuse,
    progressOf: (): StoredProgress | null => progress,
  });
}
