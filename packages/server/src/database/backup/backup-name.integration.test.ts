import { expect, test } from "vitest";

import {
  confirmableBackupsAmong,
  nameOfBackup,
  olderBackupsAmong,
  otherUnconfirmedBackupsAmong,
  unconfirmedNameOf,
  unfinishedBackupsAmong,
  unfinishedNameOf,
} from "./backup-name";

const OLDEST = "history-at-version-9-2026-12-01T08-00-00Z.db";
const MIDDLE = "history-at-version-10-2026-12-02T08-00-00Z.db";
const NEWEST = "history-at-version-11-2026-12-03T08-00-00Z.db";

test("the name of a copy tells the version of the database and the time, and every file system takes it", (): void => {
  const name: string = nameOfBackup(7, new Date("2026-12-26T09:40:00.123Z"));

  expect(name).toBe("history-at-version-7-2026-12-26T09-40-00Z.db");
});

test("of the copies before the new one, only the newest stays, whatever the order of the folder", (): void => {
  expect(olderBackupsAmong([MIDDLE, NEWEST, OLDEST], NEWEST)).toEqual([OLDEST]);
  expect(olderBackupsAmong([OLDEST, NEWEST], NEWEST)).toEqual([]);
  expect(olderBackupsAmong([NEWEST], NEWEST)).toEqual([]);
});

test("copies that are more than two too many are all removed", (): void => {
  const newCopy = "history-at-version-12-2026-12-04T08-00-00Z.db";

  expect(olderBackupsAmong([OLDEST, MIDDLE, NEWEST, newCopy], newCopy)).toEqual([MIDDLE, OLDEST]);
});

test("the new copy stays also when the clock of the computer was set back before it was made", (): void => {
  expect(olderBackupsAmong([OLDEST, MIDDLE, NEWEST], OLDEST)).toEqual([MIDDLE]);
});

test("copies of the same second are told apart by their version", (): void => {
  const [ninth, tenth]: [string, string] = [
    "history-at-version-9-2026-12-01T08-00-00Z.db",
    "history-at-version-10-2026-12-01T08-00-00Z.db",
  ];

  expect(olderBackupsAmong([tenth, ninth, NEWEST], NEWEST)).toEqual([ninth]);
});

test.each([
  "history.db",
  "history-at-version-7.db",
  "history-at-version-seven-2026-12-26T09-40-00Z.db",
  "my-history-at-version-7-2026-12-26T09-40-00Z.db",
  "history-at-version-7-2026-12-26T09-40-00Z.db.gz",
  "history-at-version-7-2026-12-26T09-40-00Z.db-wal",
  "history-at-version-7-2026-12-26T09-40-00Z copy.db",
  "history-at-version-7-2026-12-26T09-40-00Z.db\n",
])("a file with another form of name is neither an older copy nor an unfinished one: %j", (name: string): void => {
  expect(olderBackupsAmong([name, NEWEST, MIDDLE], NEWEST)).toEqual([]);
  expect(unfinishedBackupsAmong([name, `${name}.unfinished`, `${NEWEST}.unfinished.txt`])).toEqual([]);
  const marked: string[] = [name, `${name}.unconfirmed`, `${NEWEST}.unconfirmed.txt`];
  expect(otherUnconfirmedBackupsAmong(marked, NEWEST)).toEqual([]);
  expect(confirmableBackupsAmong(marked, 100)).toEqual([]);
});

test("an unfinished copy and the journal beside it are told from the finished ones", (): void => {
  const unfinished: string = unfinishedNameOf(OLDEST);

  expect(unfinished).toBe(`${OLDEST}.unfinished`);
  expect(unfinishedBackupsAmong([OLDEST, unfinished, `${unfinished}-journal`])).toEqual([
    unfinished,
    `${unfinished}-journal`,
  ]);
  expect(olderBackupsAmong([unfinished, MIDDLE, NEWEST], NEWEST)).toEqual([]);
});

test("an unconfirmed copy counts among no others, and a new one makes all others like it superfluous", (): void => {
  const [oldest, newest]: [string, string] = [unconfirmedNameOf(OLDEST), unconfirmedNameOf(NEWEST)];

  expect(oldest).toBe(`${OLDEST}.unconfirmed`);
  expect(olderBackupsAmong([oldest, MIDDLE, newest], NEWEST)).toEqual([]);
  expect(otherUnconfirmedBackupsAmong([oldest, MIDDLE, newest, unfinishedNameOf(MIDDLE)], NEWEST)).toEqual([oldest]);
});

test("the unconfirmed copies of versions that the database has left behind can be confirmed, the oldest first", (): void => {
  const names: string[] = [NEWEST, MIDDLE, OLDEST].map(unconfirmedNameOf);

  expect(confirmableBackupsAmong(names, 11)).toEqual([OLDEST, MIDDLE]);
  expect(confirmableBackupsAmong([OLDEST, MIDDLE, NEWEST], 12)).toEqual([]);
});
