import { expect, test } from "vitest";

import { RunningTurn } from "../conversation/conversation-fact";
import { emptyStore, Row, rowsOf, Store } from "../history.test-helper";
import { ReadingProblem, ReadingProgress, StoredProgress } from "../reading-progress";
import {
  AGENT,
  aMessage,
  aProgress,
  aSection,
  aTurn,
  FIRST_TURN,
  mainOf,
  UNKNOWN,
} from "../transcript-section.test-helper";

const PROBLEMS: ReadingProblem[] = [
  { kind: "unknownPart", name: "message.usage.new_field", rowCount: 4 },
  { kind: "unknownRow", name: "new-row", rowCount: 2 },
  { kind: "unreadableRow", name: null, rowCount: 1 },
  { kind: "unreadableRow", name: "assistant", rowCount: 3 },
];

test.each<[string, Partial<ReadingProgress>]>([
  ["before the first turn", {}],
  ["inside a skipped line", { insideSkippedLine: true }],
  ["in a turn of the main conversation", { runningTurn: FIRST_TURN }],
  ["in a turn of an agent", { runningTurn: { owner: AGENT, turnIndex: 1 } }],
  ["in a turn of another session", { runningTurn: { owner: mainOf("session-0"), turnIndex: 1 } }],
  ["with problems", { problems: PROBLEMS }],
])("the progress of a file is found again by its ID, %s", (_case: string, changes: Partial<ReadingProgress>): void => {
  const { repository }: Store = emptyStore();
  const progress: ReadingProgress = aProgress(changes);
  repository.save(aSection({ progress }));

  const found: StoredProgress | null = repository.progressOf("41");

  expect(found).toEqual({ ...progress, runningPrompt: null });
});

test("the prompt that started the running turn is found, and no other prompt of that turn", (): void => {
  const { repository }: Store = emptyStore();
  const turn: RunningTurn = { ...FIRST_TURN, turnIndex: 4 };
  repository.save(
    aSection({
      turns: [aTurn(), aTurn({ turnIndex: 4, ownIndex: 2, promptRowUuid: "prompt-4" })],
      messages: [
        aMessage(),
        aMessage({
          rowUuid: "prompt-4",
          turn,
          ownPosition: { turnIndex: 2, promptIndex: 2 },
          followsRowUuid: "row-3",
        }),
        // Its ID sorts before the right one, so that taking any prompt of the turn finds this one.
        aMessage({ rowUuid: "prompt-3", turn, ownPosition: { turnIndex: 2, promptIndex: 3 }, followsRowUuid: "row-4" }),
      ],
      progress: aProgress({ runningTurn: turn }),
    }),
  );

  const found: StoredProgress | null = repository.progressOf("41");

  expect(found).toMatchObject({
    runningTurn: turn,
    runningPrompt: { rowUuid: "prompt-4", ownIndex: 2, followsRowUuid: "row-3" },
  });
});

test("a turn whose owner is not known is not running for the rows that follow", (): void => {
  const { repository }: Store = emptyStore();
  repository.save(aSection({ progress: aProgress({ runningTurn: { owner: UNKNOWN, turnIndex: 1 } }) }));

  const found: StoredProgress | null = repository.progressOf("41");

  expect(found?.runningTurn).toBeNull();
});

test("a file of which nothing was read has no progress", (): void => {
  const { repository }: Store = emptyStore();
  repository.save(aSection());

  const found: StoredProgress | null = repository.progressOf("42");

  expect(found).toBeNull();
});

test("a file knows whose transcript it is, also when all its rows were copied", (): void => {
  const { database, repository }: Store = emptyStore();
  repository.save(aSection({ turns: [aTurn({ owner: mainOf("session-0") })] }));

  repository.save(
    aSection({ agentId: "agent-1", progress: aProgress({ fileId: "42", path: "/made-up/agent-1.jsonl" }) }),
  );

  const agents: Row[] = rowsOf(database, "agent");
  const owners: unknown[] = rowsOf(database, "transcript_file").map((file: Row): unknown =>
    agents.find((agent: Row): boolean => agent.id === file.agent_id),
  );
  expect(owners).toEqual([
    expect.objectContaining({ session_id: sessionKeyOf("session-1"), claude_agent_id: null }),
    expect.objectContaining({ session_id: sessionKeyOf("session-1"), claude_agent_id: "agent-1" }),
  ]);

  function sessionKeyOf(sessionId: string): unknown {
    return rowsOf(database, "session").find((session: Row): boolean => session.claude_session_id === sessionId)?.id;
  }
});

test("a file that was moved has one progress, the last one", (): void => {
  const { database, repository }: Store = emptyStore();
  const moved: ReadingProgress = aProgress({ path: "/made-up/moved.jsonl", offset: 1, precedingHash: "hash-2" });
  repository.save(aSection());

  repository.save(aSection({ progress: moved }));

  expect(repository.progressOf("41")).toEqual({ ...moved, runningPrompt: null });
  expect(rowsOf(database, "transcript_file")).toHaveLength(1);
});

test("the problems of a file are those of its last progress, and are never added to earlier ones", (): void => {
  const { repository }: Store = emptyStore();
  repository.save(aSection({ progress: aProgress({ problems: PROBLEMS }) }));
  const later: ReadingProblem[] = [{ kind: "unknownRow", name: "new-row", rowCount: 1 }];

  repository.save(aSection({ progress: aProgress({ problems: later }) }));

  expect(repository.progressOf("41")?.problems).toEqual(later);
});

test("a problem that is listed twice does not keep the section from being saved", (): void => {
  const { repository }: Store = emptyStore();
  const problem: ReadingProblem = { kind: "unknownRow", name: "new-row", rowCount: 2 };

  repository.save(aSection({ progress: aProgress({ problems: [problem, problem] }) }));

  expect(repository.progressOf("41")?.problems).toEqual([{ ...problem, rowCount: 4 }]);
});

test("a file that takes the place of another one removes its progress with its problems, and no other", (): void => {
  const { database, repository }: Store = emptyStore();
  const elsewhere: ReadingProgress = aProgress({ fileId: "43", path: "/made-up/elsewhere.jsonl", problems: PROBLEMS });
  const replacing: ReadingProgress = aProgress({
    fileId: "42",
    problems: [{ kind: "unknownRow", name: "x", rowCount: 1 }],
  });
  repository.save(aSection({ progress: aProgress({ problems: PROBLEMS }) }));
  repository.save(aSection({ progress: elsewhere }));

  repository.save(aSection({ progress: replacing }));

  expect(["41", "42", "43"].map((fileId: string): StoredProgress | null => repository.progressOf(fileId))).toEqual([
    null,
    { ...replacing, runningPrompt: null },
    { ...elsewhere, runningPrompt: null },
  ]);
  expect(rowsOf(database, "reading_problem").some((problem: Row): boolean => problem.file_id === "41")).toBe(false);
});
