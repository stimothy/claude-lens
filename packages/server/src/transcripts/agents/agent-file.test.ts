import { expect, test } from "vitest";

import { AgentFileReading, readAgentFile } from "./agent-file";
import { agentFileContent } from "./agent-file.test-helper";
import { UnreadableAgentFileError } from "./unreadable-agent-file-error";

test("the file of an agent says its type, what it is for, which tool call started it and how deep", (): void => {
  const content: string = agentFileContent({
    agentType: "bakery:baker",
    toolUseId: "toolu_7",
    spawnDepth: 2,
    description: "Count the sacks in the cellar",
  });

  const reading: AgentFileReading = readAgentFile(content);

  expect(reading).toStrictEqual({
    agentType: "bakery:baker",
    description: "Count the sacks in the cellar",
    toolUseId: "toolu_7",
    depth: 2,
    unknownParts: [],
  });
});

test.each([undefined, null])(
  "a file whose type, description, tool call and depth are %s is read, and each is reported as unknown",
  (nothing: undefined | null): void => {
    const content: string = agentFileContent({
      agentType: nothing,
      description: nothing,
      toolUseId: nothing,
      spawnDepth: nothing,
    });

    const reading: AgentFileReading = readAgentFile(content);

    expect(reading).toStrictEqual({
      agentType: null,
      description: undefined,
      toolUseId: null,
      depth: null,
      unknownParts: ["agentType", "description", "toolUseId", "spawnDepth"],
    });
  },
);

test("a file whose description is malformed is read without it, because the rest tells who started the agent", (): void => {
  const content: string = agentFileContent({ description: ["SECRET"] });

  const reading: AgentFileReading = readAgentFile(content);

  expect(reading).toStrictEqual({
    agentType: "baker",
    description: undefined,
    toolUseId: "toolu_made_up_1",
    depth: 1,
    unknownParts: ["description"],
  });
});

test("the fields that only some files have are known, and others are reported by their guarded names", (): void => {
  const content: string = agentFileContent({
    agentType: "SECRET type",
    launchedWithDefaults: true,
    modelNotNamed: true,
    parentAgentId: "a0000000000000002",
    revivedAt: 1,
    skillDenies: {},
    spawnMode: "made up",
    spawnedWithWorktree: true,
    worktreeBranch: "made up",
    worktreePath: "SECRET path",
    ovenLight: "on",
    "SECRET field": 1,
  });

  const reading: AgentFileReading = readAgentFile(content);

  expect(reading).toMatchObject({ agentType: "<withheld>", unknownParts: ["agentType", "ovenLight", "<withheld>"] });
  expect(JSON.stringify(reading)).not.toContain("SECRET");
});

test("a file is refused when any of its fields is malformed, and only their names are told", (): void => {
  const content: string = agentFileContent({ agentType: ["SECRET"], toolUseId: 7, spawnDepth: -1 });

  expect((): AgentFileReading => readAgentFile(content)).toThrow(
    new UnreadableAgentFileError(["agentType", "toolUseId", "spawnDepth"]),
  );
});

test.each(["", '{"description": "SECRET', "null", '["SECRET"]', '"SECRET"'])(
  "a text that is no object is refused without quoting it: %s",
  (content: string): void => {
    const error: unknown = errorOf((): AgentFileReading => readAgentFile(content));

    expect(error).toEqual(new UnreadableAgentFileError([]));
    expect(error).not.toHaveProperty("cause");
    expect(String(error)).not.toContain("SECRET");
  },
);

test("the error of a file says what is wrong with it", (): void => {
  const malformed = new UnreadableAgentFileError(["agentType", "spawnDepth"]);
  const noObject = new UnreadableAgentFileError([]);

  const texts: string[] = [malformed, noObject].map(String);

  expect(texts).toEqual([
    "UnreadableAgentFileError: The file of the agent cannot be read: agentType, spawnDepth.",
    "UnreadableAgentFileError: The file of the agent is not a JSON object.",
  ]);
});

function errorOf(action: () => unknown): unknown {
  try {
    action();
  } catch (error: unknown) {
    return error;
  }

  throw new Error("The action was expected to fail.");
}
