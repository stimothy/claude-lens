import { expect, test } from "vitest";

import { projectFolder } from "./project-folder";

test.each<[string, string | null, string | null, string | null]>([
  ["the folder that a session started in", null, "/made-up/bakery", "/made-up/bakery"],
  ["the folder before the first worktree", "/made-up/bakery", "/made-up/garden", "/made-up/bakery"],
  ["the folder around the worktree of a start", null, "/made-up/bakery/.claude/worktrees/oven", "/made-up/bakery"],
  ["the folder around the worktree of a start, with a slash", null, "/bakery/.claude/worktrees/oven/", "/bakery"],
  ["the folder around a worktree that another was entered from", "/bakery/.claude/worktrees/oven", null, "/bakery"],
  ["the folder around a worktree on Windows", null, "C:\\bakery\\.claude\\worktrees\\oven", "C:\\bakery"],
  ["a folder inside a worktree itself", null, "/b/.claude/worktrees/oven/src", "/b/.claude/worktrees/oven/src"],
  ["a worktree somewhere else itself", null, "/trees/oven", "/trees/oven"],
  ["nothing without a folder", null, null, null],
])(
  "the project is %s",
  (_case: string, folderBeforeWorktree: string | null, startFolder: string | null, expected: string | null): void => {
    const project: string | null = projectFolder(folderBeforeWorktree, startFolder);

    expect(project).toBe(expected);
  },
);
