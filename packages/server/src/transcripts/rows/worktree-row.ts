import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "./known-fields";
import { checkedRow, RawRow } from "./raw-row";
import { FactReading } from "./row-reading";

const WORKTREE_FIELDS: KnownFields = {
  ...knownByName("sessionId", "type"),
  worktreeSession: knownByName(
    "enteredExisting",
    "extensionRoot",
    "originalBranch",
    "originalCwd",
    "originalHeadCommit",
    "preEnterOriginalCwd",
    "sessionId",
    "worktreeBranch",
    "worktreeName",
    "worktreePath",
  ),
};

const WORKTREE_ROW: z.ZodType<WorktreeRow> = z.object({
  sessionId: z.string(),
  worktreeSession: z
    .object({
      preEnterOriginalCwd: z.string(),
      worktreePath: z.string(),
      worktreeName: z.string(),
      worktreeBranch: z.string(),
    })
    .nullable(),
});

interface WorktreeSession {
  preEnterOriginalCwd: string;
  worktreePath: string;
  worktreeName: string;
  worktreeBranch: string;
}

interface WorktreeRow {
  sessionId: string;
  worktreeSession: WorktreeSession | null;
}

/**
 * Reads the row that says which worktree the session works in.
 *
 * @throws {@link UnreadableRowError} if a field is missing or malformed.
 */
export function readWorktreeRow(row: RawRow): FactReading {
  const { sessionId, worktreeSession }: WorktreeRow = checkedRow(row, WORKTREE_ROW);

  return {
    outcome: "fact",
    fact: {
      kind: "worktree",
      sessionId,
      worktree: worktreeSession && {
        // originalCwd is no replacement: it can itself be a worktree when the session moved from one to another.
        folderBeforeEntering: worktreeSession.preEnterOriginalCwd,
        path: worktreeSession.worktreePath,
        name: worktreeSession.worktreeName,
        branch: worktreeSession.worktreeBranch,
      },
    },
    context: null,
    unknownParts: unknownFields(row, WORKTREE_FIELDS),
  };
}
