/** Which worktree a session works in from this row on. */
export interface WorktreeFact {
  /** Marks a change of the worktree. */
  kind: "worktree";
  /** The session that entered or left the worktree. */
  sessionId: string;
  /** The worktree, or `null` when the session works in none. */
  worktree: Worktree | null;
}

/** A Git worktree that a session works in. */
export interface Worktree {
  /** The folder that the session was in before it first entered a worktree. */
  folderBeforeEntering: string;
  /** The folder of the worktree. */
  path: string;
  /** The name that Claude Code gave the worktree. */
  name: string;
  /** The branch that the worktree was entered with, or `null` when the row names none. */
  branch: string | null;
}
