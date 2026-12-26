import { expect, test } from "vitest";

import { BackupError } from "./backup-error";

test.each<[string, unknown, string]>([
  ["a damaged database", sqliteError(11), "but history.db is damaged."],
  ["a file that is no database", sqliteError(26), "but history.db is damaged."],
  ["an index that is damaged, by its longer number", sqliteError(779), "but history.db is damaged."],
  ["a full disk that SQLite meets", sqliteError(13), "but the disk has no room for the copy."],
  ["a full disk that the system tells of", systemError("ENOSPC"), "but the disk has no room for the copy."],
  ["a file that SQLite cannot create", sqliteError(14), "cannot be made or written to."],
  ["a folder that is closed", systemError("EACCES"), "cannot be made or written to."],
  ["a file in the place of the folder", systemError("EEXIST"), "cannot be made or written to."],
  ["a link that leads to no folder", systemError("ENOENT"), "a link to one, that your user can write to"],
  ["another failure of SQLite", sqliteError(10), "but the copy failed."],
  ["something that is no error", "SECRET", "but the copy failed."],
])("%s is told in fixed words, with the error as the cause", (_case: string, cause: unknown, reason: string): void => {
  const error: BackupError = BackupError.from(cause);

  expect(error.message).toContain(reason);
  expect(error.message).toContain("Nothing in the history was changed.");
  expect(error.message).not.toMatch(/SECRET|\/home\/ada/);
  expect(error.cause).toBe(cause);
});

test("a failure of the copy that is known already keeps its own words", (): void => {
  const error = new BackupError("failedCheck");

  expect(BackupError.from(error)).toBe(error);
});

function sqliteError(errcode: number): Error {
  return Object.assign(new Error("unable to open database: /home/ada/SECRET.db"), {
    code: "ERR_SQLITE_ERROR",
    errcode,
  });
}

function systemError(code: string): Error {
  return Object.assign(new Error(`${code}: open '/home/ada/SECRET.db'`), { code });
}
