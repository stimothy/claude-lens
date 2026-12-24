import { expect, test } from "vitest";

import { readRow } from "../read-row";
import {
  fieldsNamed,
  FOLDER,
  MadeUpRow,
  noWorktreeRow,
  rowLine,
  SESSION_ID,
  worktreeRow,
} from "../row-builders.test-helper";
import { RowReading } from "../row-reading";
import { UnreadableRowError } from "../unreadable-row-error";

test("a session that enters a worktree says where it was before and where it is now", (): void => {
  const row: MadeUpRow = worktreeRow({
    originalCwd: "/home/ada/bakery/.claude/worktrees/old-oven",
    preEnterOriginalCwd: "/home/ada/bakery",
    worktreePath: "/home/ada/bakery/.claude/worktrees/new-oven",
    worktreeName: "new-oven",
    worktreeBranch: "feat/new-oven",
  });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toEqual({
    outcome: "fact",
    fact: {
      kind: "worktree",
      sessionId: SESSION_ID,
      worktree: {
        folderBeforeEntering: "/home/ada/bakery",
        path: "/home/ada/bakery/.claude/worktrees/new-oven",
        name: "new-oven",
        branch: "feat/new-oven",
      },
    },
    context: null,
    unknownParts: [],
  });
});

test("a session that leaves its worktree says that it is in none", (): void => {
  const row: MadeUpRow = noWorktreeRow();

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ fact: { kind: "worktree", worktree: null }, unknownParts: [] });
});

test("a worktree without a branch is read, and the missing branch is reported as unknown", (): void => {
  const row: MadeUpRow = worktreeRow({ worktreeBranch: undefined });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({
    fact: { worktree: { folderBeforeEntering: FOLDER, branch: null } },
    unknownParts: ["worktreeSession.worktreeBranch"],
  });
});

test("an unknown field of a worktree is reported by its path", (): void => {
  const row: MadeUpRow = worktreeRow({ ovenLight: "on" });

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: ["worktreeSession.ovenLight"] });
});

test("the fields that only some worktrees have are known", (): void => {
  const row: MadeUpRow = worktreeRow(fieldsNamed("originalBranch", "originalHeadCommit"));

  const reading: RowReading = readRow(rowLine(row));

  expect(reading).toMatchObject({ outcome: "fact", unknownParts: [] });
});

test("a worktree is refused when it lacks the folder that the session came from, its path or its name", (): void => {
  const line: string = rowLine(
    worktreeRow({ preEnterOriginalCwd: undefined, worktreePath: undefined, worktreeName: undefined }),
  );

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("worktree-state", [
      "worktreeSession.preEnterOriginalCwd",
      "worktreeSession.worktreePath",
      "worktreeSession.worktreeName",
    ]),
  );
});

test("a worktree is refused when any of its fields is malformed, also the branch that it may lack", (): void => {
  const line: string = rowLine({
    ...worktreeRow({ preEnterOriginalCwd: 7, worktreePath: 7, worktreeName: 7, worktreeBranch: 7 }),
    sessionId: 7,
  });

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("worktree-state", [
      "sessionId",
      "worktreeSession.preEnterOriginalCwd",
      "worktreeSession.worktreePath",
      "worktreeSession.worktreeName",
      "worktreeSession.worktreeBranch",
    ]),
  );
});

test("a row that does not say which session it means or whether it is in a worktree is refused", (): void => {
  const line: string = rowLine({ type: "worktree-state" });

  expect((): RowReading => readRow(line)).toThrow(
    new UnreadableRowError("worktree-state", ["sessionId", "worktreeSession"]),
  );
});
