import { expect, test } from "vitest";

import { TranscriptFile } from "../../transcripts";
import { SmallFileProblems } from "./small-file-problems";

test("what was not understood is counted by its kind and its name, once for each file", (): void => {
  const problems = new SmallFileProblems();

  problems.replace(fileOf("agent-1"), [
    { kind: "unknownPart", name: "oven" },
    { kind: "unknownPart", name: "oven" },
    { kind: "unreadableFile", name: null },
  ]);
  problems.replace(fileOf("agent-2"), [
    { kind: "unknownPart", name: "oven" },
    { kind: "unreadableFile", name: "oven" },
  ]);

  expect(problems.soFar()).toEqual([
    { kind: "unknownPart", name: "oven", fileCount: 2 },
    { kind: "unreadableFile", name: null, fileCount: 1 },
    { kind: "unreadableFile", name: "oven", fileCount: 1 },
  ]);
});

test("a file that is read again counts with its latest reading, also after it was moved", (): void => {
  const problems = new SmallFileProblems();
  problems.replace(fileOf("agent-1"), [{ kind: "unreadableFile", name: null }]);
  problems.replace(fileOf("agent-2"), [{ kind: "unreadableFile", name: null }]);

  problems.replace({ ...fileOf("agent-1"), path: "garden/moved.jsonl" }, [{ kind: "unknownPart", name: "oven" }]);
  problems.replace(fileOf("agent-2"), []);

  expect(problems.soFar()).toEqual([{ kind: "unknownPart", name: "oven", fileCount: 1 }]);
});

test("agents of the same ID in two sessions are two files", (): void => {
  const problems = new SmallFileProblems();

  problems.replace(fileOf("agent-1"), [{ kind: "unknownPart", name: "oven" }]);
  problems.replace({ ...fileOf("agent-1"), sessionId: "session-2" }, [{ kind: "unknownPart", name: "oven" }]);

  expect(problems.soFar()).toEqual([{ kind: "unknownPart", name: "oven", fileCount: 2 }]);
});

function fileOf(agentId: string): TranscriptFile {
  return { path: `bakery/${agentId}.jsonl`, sessionId: "session-1", agentId };
}
