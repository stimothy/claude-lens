const WORKTREE_BELOW_PROJECT = /[/\\]\.claude[/\\]worktrees[/\\][^/\\]+[/\\]?$/;

/**
 * Finds the project of a session: the folder that it was in before it first entered a worktree, or else the one that it
 * started in. A worktree that Claude Code made below a project belongs to that project.
 */
export function projectFolder(folderBeforeWorktree: string | null, startFolder: string | null): string | null {
  return (folderBeforeWorktree ?? startFolder)?.replace(WORKTREE_BELOW_PROJECT, "") ?? null;
}
