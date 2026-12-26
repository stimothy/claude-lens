import { expect, test } from "vitest";

import { AgentStart, FactOwner } from "../../sessions";
import { agentOf, MAIN, UNKNOWN } from "../../sessions/transcript-section.test-helper";
import { RowContext } from "../../transcripts";
import { AgentStarts } from "./agent-starts";

test.each<[string, [string, number][], string]>([
  [
    "the earliest row, also when it stands further down",
    [
      ["bakery", 2000],
      ["garden", 1000],
      ["cellar", 3000],
    ],
    "garden",
  ],
  [
    "the last of the rows with the earliest time",
    [
      ["bakery", 1000],
      ["garden", 1000],
      ["cellar", 3000],
    ],
    "garden",
  ],
])(
  "a conversation started in the surroundings of %s",
  (_case: string, rows: [string, number][], folder: string): void => {
    const starts = new AgentStarts();

    for (const [rowFolder, time] of rows) {
      starts.lookAt(MAIN, contextIn(rowFolder, time));
    }

    expect(starts.found().map((start: AgentStart): string => start.folder)).toEqual([folder]);
  },
);

test("each conversation has a start of its own, and nobody knows that of an unknown agent", (): void => {
  const owners: FactOwner[] = [MAIN, agentOf("session-1", "agent-1"), agentOf("session-2", "agent-1"), UNKNOWN];
  const starts = new AgentStarts();

  for (const owner of owners) {
    starts.lookAt(owner, contextIn("bakery", 1000));
  }

  expect(starts.found().map(({ owner }: AgentStart): FactOwner => owner)).toEqual(owners.slice(0, 3));
});

test("the first copied row counts, whatever its time, and is kept apart from the rows of the conversation itself", (): void => {
  const starts = new AgentStarts();

  starts.lookAt(MAIN, { ...contextIn("copied first", 2000), isCopy: true });
  starts.lookAt(MAIN, contextIn("own", 3000));
  starts.lookAt(MAIN, { ...contextIn("copied later", 1000), isCopy: true });

  expect(starts.found()).toMatchObject([
    { folder: "copied first", isFromCopy: true },
    { folder: "own", isFromCopy: false },
  ]);
});

function contextIn(folder: string, time: number): RowContext {
  return {
    sessionId: "session-1",
    agentId: null,
    isSidechain: false,
    uuid: "row-1",
    isCopy: false,
    parentUuid: null,
    promptId: null,
    time: new Date(time),
    folder,
    branch: "main",
    version: "2.1.358",
    entrypoint: "cli",
    sessionKind: "bg",
  };
}
