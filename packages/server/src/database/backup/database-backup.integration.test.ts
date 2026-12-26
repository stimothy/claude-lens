import {
  chmodSync,
  copyFileSync,
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  statSync,
  truncateSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { DatabaseSync, SQLOutputValue, StatementSync } from "node:sqlite";
import { expect, Mock, MockInstance, onTestFinished, test, vi } from "vitest";

import { temporaryFolder } from "../../configuration/temporary-folder.test-helper";
import { ErrorReport } from "../../disclosure";
import { migrate } from "../migrate";
import { Migration } from "../migration";
import { MIGRATIONS } from "../migrations";
import { openDatabase } from "../open-database";
import { interceptStatement } from "../statement-interception.test-helper";
import { BackupPlan, DatabaseBackup } from "./database-backup";
import { aBackupPlan } from "./database-backup.test-helper";

const CREATE_PARCELS: Migration = {
  description: "create the parcels",
  sql: "CREATE TABLE parcel (label TEXT) STRICT;",
};
const CREATE_LABELS: Migration = { description: "create the labels", sql: "CREATE TABLE label (id INTEGER) STRICT;" };
const LOSE_PARCELS: Migration = { description: "lose the parcels by mistake", sql: "DELETE FROM parcel;" };
const FAIL: Migration = { description: "fail", sql: "DELETE FROM parcel; INSERT INTO missing VALUES (1);" };

const NAME = "history-at-version-1-2026-12-26T09-40-00Z.db";
const OLDEST = "history-at-version-1-2026-12-01T08-00-00Z.db";
const OLDER = "history-at-version-1-2026-12-02T08-00-00Z.db";
const UNCONFIRMED = `${NAME}.unconfirmed`;
// The usual size of a page in SQLite.
const PAGE_IN_BYTES = 4096;

/** A database at version 1 with a parcel, and the plan for its copies. */
interface Shelf {
  database: DatabaseSync;
  databaseFile: string;
  plan: BackupPlan;
}

interface Prepares {
  prepare: (this: DatabaseSync, sql: string) => StatementSync;
}

test.each(["DELETE", "WAL"])(
  "a database in the journal mode %s is copied as it was before its migration, with what is only in its log",
  (journalMode: string): void => {
    const kept: string[] = [];
    // A quote would end the name in SQL text, and so the copy would fail.
    const folder: string = join(temporaryFolder(), `Ada's "own" folder`, "backups");
    const shelf: Shelf = shelfWith({ folder, onKept: (file: string): unknown => kept.push(file) }, journalMode);
    expect(readFileSync(shelf.databaseFile).includes("a clock")).toBe(journalMode === "DELETE");

    migrateShelf(shelf, LOSE_PARCELS);

    expect(kept).toEqual([join(folder, NAME)]);
    expect(readdirSync(folder)).toEqual([NAME]);
    expect((statSync(folder).mode & 0o777).toString(8)).toBe("700");
    expect(contentsOf(join(folder, NAME))).toEqual({ version: 1, labels: ["a clock"] });
    expect(contentsOf(shelf.databaseFile)).toEqual({ version: 2, labels: [] });
  },
);

test("a new database and one that is up to date are not copied", (): void => {
  const plan: BackupPlan = aBackupPlan({ onKept: (): never => expect.unreachable("There was nothing to copy.") });
  const databaseFile: string = join(temporaryFolder(), "history.db");

  openDatabase(databaseFile, { backup: plan }).close();
  openDatabase(databaseFile, { backup: plan }).close();

  expect(existsSync(plan.folder)).toBe(false);
});

test("a database of an older version of the tool is copied when it is opened", (): void => {
  const plan: BackupPlan = aBackupPlan();
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveDatabaseOfTheFirstVersion(databaseFile);

  openDatabase(databaseFile, { backup: plan }).close();

  expect(readdirSync(plan.folder)).toEqual([NAME]);
  expect(versionIn(join(plan.folder, NAME))).toBe(1);
  expect(versionIn(databaseFile)).toBe(MIGRATIONS.length);
});

test("a database that is in use is not migrated when nobody says where to copy it to", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveDatabaseOfTheFirstVersion(databaseFile);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow("only when it can be copied before");

  expect(versionIn(databaseFile)).toBe(1);
});

test("a copy is unfinished until it is checked and unconfirmed until it is migrated, and nothing can write meanwhile", (): void => {
  const shelf: Shelf = shelfWith();
  const seen: [string, string[]][] = [];
  const writeOfAnother = (): void => writeThroughAnotherConnection(shelf.databaseFile);
  beforeTheCheck((): void => {
    seen.push(["is checked", readdirSync(shelf.plan.folder)]);
    expect(writeOfAnother).toThrow("database is locked");
  });
  interceptStatement(shelf.database, LOSE_PARCELS.sql, (runStatement: () => void): void => {
    seen.push(["migrates", readdirSync(shelf.plan.folder)]);
    expect(writeOfAnother).toThrow("database is locked");
    runStatement();
  });

  migrateShelf(shelf, LOSE_PARCELS);

  expect(seen).toEqual([
    ["is checked", [`${NAME}.unfinished`]],
    ["migrates", [UNCONFIRMED]],
  ]);
  expect(readdirSync(shelf.plan.folder)).toEqual([NAME]);
});

test.each<[string, (file: string) => void]>([
  ["has a page of zeros", emptyTheLastPage],
  ["has lost its end", (file: string): void => truncateSync(file, statSync(file).size - PAGE_IN_BYTES)],
  ["is no database", (file: string): void => writeFileSync(file, "x".repeat(8192))],
  ["has another version", (file: string): void => setVersion(file, 7)],
])(
  "a copy that %s stops everything: no migration runs and no older copy goes",
  (_case: string, damage: (file: string) => void): void => {
    const shelf: Shelf = shelfWith();
    const older: string[] = leaveCopies(shelf.plan.folder, OLDEST, OLDER);
    beforeTheCheck(damage);

    expect((): void => migrateShelf(shelf, LOSE_PARCELS)).toThrow(
      backupError("the copy did not pass its check, although history.db does"),
    );

    expect(contentsOf(shelf.databaseFile)).toEqual({ version: 1, labels: ["a clock"] });
    expect(readdirSync(shelf.plan.folder)).toEqual(older);
  },
);

test("a damaged history that is copied without an error is named as damaged, with the way out", (): void => {
  const shelf: Shelf = shelfWith();
  loseAnEntryOfAnIndex(shelf.databaseFile);
  const older: string[] = leaveCopies(shelf.plan.folder, OLDEST, OLDER);

  expect((): void => migrateShelf(shelf, LOSE_PARCELS)).toThrow(
    backupError(
      "but history.db is damaged. Nothing in the history was changed. The README of claude-lens says how to put an " +
        "earlier copy in its place. Without one, move history.db into a new folder in .claude-lens, together with " +
        "history.db-wal, history.db-shm and history.db-journal if they are there, and claude-lens begins a new history.",
    ),
  );

  expect(contentsOf(shelf.databaseFile)).toEqual({ version: 1, labels: ["a clock", "a lamp"] });
  expect(readdirSync(shelf.plan.folder)).toEqual(older);
});

test("a folder that cannot be made stops everything: no migration runs", (): void => {
  const shelf: Shelf = shelfWith();
  writeFileSync(shelf.plan.folder, "a file of the user");

  expect((): void => migrateShelf(shelf, LOSE_PARCELS)).toThrow(backupError("cannot be made or written to"));

  expect(contentsOf(shelf.databaseFile)).toEqual({ version: 1, labels: ["a clock"] });
  expect(readFileSync(shelf.plan.folder, "utf8")).toBe("a file of the user");
});

test.each([NAME, UNCONFIRMED, `${NAME}.unfinished`])(
  "an empty file that is there under the name %s is not written into or replaced",
  (name: string): void => {
    const shelf: Shelf = shelfWith();
    leaveCopies(shelf.plan.folder, name);

    // A start removes an unfinished copy before this step, so only a file that comes in between can have that name.
    expect((): void => backupAt(shelf, shelf.plan.time).make(1)).toThrow(backupError("is there already"));

    expect(readdirSync(shelf.plan.folder)).toEqual([name]);
    expect(statSync(join(shelf.plan.folder, name)).size).toBe(0);
  },
);

test.each<[string, Migration, (database: DatabaseSync) => void]>([
  ["a migration fails", FAIL, (): void => undefined],
  [
    "the end of the transaction fails",
    LOSE_PARCELS,
    (database: DatabaseSync): void =>
      interceptStatement(database, "COMMIT", (): never => {
        throw new Error("disk I/O error");
      }),
  ],
])(
  "when %s, its copy goes again, no older one does and nobody hears of a copy",
  (_case: string, migration: Migration, prepare: (database: DatabaseSync) => void): void => {
    const shelf: Shelf = shelfWith({ onKept: (): never => expect.unreachable("The copy was not kept.") });
    const older: string[] = leaveCopies(shelf.plan.folder, OLDEST, OLDER);
    prepare(shelf.database);

    expect((): void => migrateShelf(shelf, migration)).toThrow();

    expect(contentsOf(shelf.databaseFile)).toEqual({ version: 1, labels: ["a clock"] });
    expect(readdirSync(shelf.plan.folder)).toEqual(older);
  },
);

test("the third copy removes the first one, and nothing that is not a copy of the tool's own", (): void => {
  const shelf: Shelf = shelfWith();
  const others: string[] = leaveCopies(
    shelf.plan.folder,
    "history.db",
    `${OLDEST}.gz`,
    `my-${OLDEST}`,
    `my-${OLDEST}.unconfirmed`,
    `${OLDEST}.unconfirmed.txt`,
  );
  // A folder is no copy, whatever its name is.
  const folder = "history-at-version-1-2026-11-01T08-00-00Z.db";
  others.push(folder, `${folder}.unconfirmed`);
  mkdirSync(join(shelf.plan.folder, folder));
  mkdirSync(join(shelf.plan.folder, `${folder}.unconfirmed`));
  leaveCopies(shelf.plan.folder, OLDEST, OLDER);

  migrateShelf(shelf, LOSE_PARCELS);

  expect(readdirSync(shelf.plan.folder).sort()).toEqual([...others, OLDER, NAME].sort());
});

test("what a copy that was cut off has left is removed at the next opening, also when nothing is migrated", (): void => {
  const plan: BackupPlan = aBackupPlan();
  const databaseFile: string = join(temporaryFolder(), "history.db");
  openDatabase(databaseFile).close();
  leaveCopies(plan.folder, OLDER, `${NAME}.unfinished`, `${NAME}.unfinished-journal`, "notes.unfinished");

  openDatabase(databaseFile, { backup: plan }).close();

  expect(readdirSync(plan.folder)).toEqual([OLDER, "notes.unfinished"]);
});

test("a copy that cannot be renamed is reported, stops no migration and costs no older copy", (): void => {
  const report: Mock<ErrorReport> = vi.fn();
  const kept: string[] = [];
  const shelf: Shelf = shelfWith({ report, onKept: (file: string): unknown => kept.push(file) });
  const older: string[] = leaveCopies(shelf.plan.folder, OLDEST, OLDER);
  interceptStatement(shelf.database, LOSE_PARCELS.sql, (runStatement: () => void): void => {
    closeUntilTheTestEnds(shelf.plan.folder);
    runStatement();
  });

  migrateShelf(shelf, LOSE_PARCELS);

  expect(contentsOf(shelf.databaseFile).version).toBe(2);
  expect(report.mock.calls).toEqual([
    [notDone(`${UNCONFIRMED} in the folder backups of .claude-lens cannot be renamed. The next start tries again.`)],
  ]);
  // The person has to find the copy, so its name is the one that it has.
  expect(kept).toEqual([join(shelf.plan.folder, UNCONFIRMED)]);
  expect(readdirSync(shelf.plan.folder)).toEqual([...older, UNCONFIRMED]);
});

test("starts that are killed while they migrate leave one unconfirmed copy and every confirmed one", (): void => {
  const shelf: Shelf = shelfWith();
  const confirmed: string[] = leaveCopies(shelf.plan.folder, OLDEST, OLDER);
  // Such a copy of another version is no use either, because the database has not left that version behind.
  leaveCopies(shelf.plan.folder, "history-at-version-5-2026-12-03T08-00-00Z.db.unconfirmed");
  const atTheCheck: number[] = [];
  beforeTheCheck((): unknown => atTheCheck.push(readdirSync(shelf.plan.folder).length));

  for (const second of [1, 2, 3]) {
    killWhileItMigrates(shelf, timeOf(second));
  }

  expect(readdirSync(shelf.plan.folder)).toEqual([...confirmed, `${nameAt(1, 3)}.unconfirmed`]);
  expect(atTheCheck).toEqual([4, 4, 4]);

  migrateShelf(shelf, LOSE_PARCELS, timeOf(4));

  expect(readdirSync(shelf.plan.folder)).toEqual([OLDER, nameAt(1, 4)]);
});

test("a copy that does not pass its check costs no unconfirmed copy from before it", (): void => {
  const shelf: Shelf = shelfWith();
  killWhileItMigrates(shelf, timeOf(1));
  beforeTheCheck(emptyTheLastPage);

  expect((): void => migrateShelf(shelf, LOSE_PARCELS, timeOf(2))).toThrow(backupError("did not pass its check"));

  expect(readdirSync(shelf.plan.folder)).toEqual([`${nameAt(1, 1)}.unconfirmed`]);
});

test.each<[string, Migration[], string[]]>([
  ["nothing more is to migrate", [LOSE_PARCELS], [OLDER, nameAt(1, 1)]],
  ["another migration is to run", [LOSE_PARCELS, CREATE_LABELS], [nameAt(1, 1), nameAt(2, 2)]],
])(
  "a copy whose migrations have succeeded just before a kill is confirmed by the next start, when %s",
  (_case: string, migrations: Migration[], expected: string[]): void => {
    const shelf: Shelf = shelfWith();
    leaveCopies(shelf.plan.folder, OLDEST, OLDER);
    killAfterItHasMigrated(shelf, timeOf(1));
    expect(readdirSync(shelf.plan.folder)).toEqual([OLDEST, OLDER, `${nameAt(1, 1)}.unconfirmed`]);

    migrate(shelf.database, [CREATE_PARCELS, ...migrations], backupAt(shelf, timeOf(2)));

    expect(readdirSync(shelf.plan.folder)).toEqual(expected);
    expect(contentsOf(join(shelf.plan.folder, nameAt(1, 1)))).toEqual({ version: 1, labels: ["a clock"] });
  },
);

test("a file that has the final name of an unconfirmed copy is not replaced, and is named as what is in the way", (): void => {
  const report: Mock<ErrorReport> = vi.fn();
  const shelf: Shelf = shelfWith({ report });
  leaveCopies(shelf.plan.folder, NAME);
  writeFileSync(join(shelf.plan.folder, UNCONFIRMED), "a copy");

  backupAt(shelf, timeOf(1)).tidy(2);

  expect(readdirSync(shelf.plan.folder)).toEqual([NAME, UNCONFIRMED]);
  expect(statSync(join(shelf.plan.folder, NAME)).size).toBe(0);
  expect(report).toHaveBeenCalledTimes(1);
  const error: unknown = report.mock.calls[0]?.[0];
  expect(error).toMatchObject({
    name: "BackupFolderError",
    message: `${NAME} in the folder backups of .claude-lens is in the way of a copy that should get this name. Move it elsewhere.`,
  });
  // The words of a refused start would be untrue here, because the server goes on.
  expect(error).not.toHaveProperty("cause");
});

test("a start that has nothing to migrate leaves an unconfirmed copy of the same version as it is", (): void => {
  const shelf: Shelf = shelfWith();
  killWhileItMigrates(shelf, timeOf(1));

  migrate(shelf.database, [CREATE_PARCELS], backupAt(shelf, timeOf(2)));

  expect(readdirSync(shelf.plan.folder)).toEqual([`${nameAt(1, 1)}.unconfirmed`]);
});

test("a new history that an older tool begins at the same version costs no copy of the old one", (): void => {
  const shelf: Shelf = shelfWith();
  migrateShelf(shelf, LOSE_PARCELS, timeOf(1));
  const newShelf: Shelf = { ...shelfWith(), plan: shelf.plan };

  migrateShelf(newShelf, CREATE_LABELS, timeOf(2));

  expect(readdirSync(shelf.plan.folder)).toEqual([nameAt(1, 1), nameAt(1, 2)]);
  expect(contentsOf(join(shelf.plan.folder, nameAt(1, 1))).labels).toEqual(["a clock"]);
});

test("a migration that fails after a copy was put back costs not that copy", (): void => {
  const shelf: Shelf = shelfWith();
  migrateShelf(shelf, LOSE_PARCELS, timeOf(1));
  const putBack: string = join(temporaryFolder(), "history.db");
  copyFileSync(join(shelf.plan.folder, nameAt(1, 1)), putBack);
  const restored: Shelf = { ...shelf, databaseFile: putBack, database: connectUntilTheTestEnds(putBack) };

  expect((): void => migrateShelf(restored, FAIL, timeOf(2))).toThrow("Migration 2 (fail) failed.");

  expect(readdirSync(shelf.plan.folder)).toEqual([nameAt(1, 1)]);
});

test("a copy that cannot be removed after a failed migration hides nothing of why that failed", (): void => {
  const report: Mock<ErrorReport> = vi.fn();
  const shelf: Shelf = shelfWith({ report });
  interceptStatement(shelf.database, FAIL.sql, (runStatement: () => void): void => {
    closeUntilTheTestEnds(shelf.plan.folder);
    runStatement();
  });

  expect((): void => migrateShelf(shelf, FAIL)).toThrow("Migration 2 (fail) failed.");

  expect(report.mock.calls).toEqual([
    [notDone(`${UNCONFIRMED} in the folder backups of .claude-lens cannot be removed. Remove it yourself.`)],
  ]);
});

test("a folder of copies that cannot be looked at is reported and stops no start that needs no copy", (): void => {
  const report: Mock<ErrorReport> = vi.fn();
  const plan: BackupPlan = aBackupPlan({ report });
  mkdirSync(plan.folder);
  closeUntilTheTestEnds(plan.folder, 0o000);

  openDatabase(join(temporaryFolder(), "history.db"), { backup: plan }).close();

  expect(report.mock.calls).toEqual([
    [notDone("What is no longer needed in the folder backups of .claude-lens cannot be removed. Remove it yourself.")],
  ]);
});

function shelfWith(changes: Partial<BackupPlan> = {}, journalMode: string = "WAL"): Shelf {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const database: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  database.exec(`PRAGMA journal_mode = ${journalMode}`);
  migrate(database, [CREATE_PARCELS]);
  database.exec("INSERT INTO parcel VALUES ('a clock')");

  return { database, databaseFile, plan: aBackupPlan(changes) };
}

function connectUntilTheTestEnds(databaseFile: string): DatabaseSync {
  const database = new DatabaseSync(databaseFile);
  onTestFinished((): void => database.close());

  return database;
}

function migrateShelf(shelf: Shelf, migration: Migration, time: Date = shelf.plan.time): void {
  migrate(shelf.database, [CREATE_PARCELS, migration], backupAt(shelf, time));
}

function backupAt({ databaseFile, plan }: Shelf, time: Date): DatabaseBackup {
  return new DatabaseBackup(databaseFile, { ...plan, time });
}

/** Does what a start has done when it is killed before its migrations have succeeded, which SQLite then undoes. */
function killWhileItMigrates(shelf: Shelf, time: Date): void {
  const backup: DatabaseBackup = backupAt(shelf, time);
  backup.tidy(1);
  backup.make(1);
}

/** Does what a start has done when it is killed right after its migrations have succeeded. */
function killAfterItHasMigrated(shelf: Shelf, time: Date): void {
  const backup: DatabaseBackup = backupAt(shelf, time);
  vi.spyOn(backup, "keep").mockImplementation((): void => undefined);
  migrate(shelf.database, [CREATE_PARCELS, LOSE_PARCELS], backup);
}

function timeOf(second: number): Date {
  return new Date(Date.UTC(2026, 11, 26, 9, 40, second));
}

function nameAt(version: number, second: number): string {
  return `history-at-version-${version}-2026-12-26T09-40-0${second}Z.db`;
}

function leaveDatabaseOfTheFirstVersion(databaseFile: string): void {
  const database = new DatabaseSync(databaseFile);
  migrate(database, MIGRATIONS.slice(0, 1));
  database.close();
}

/** Leaves empty files, because only the names of older copies matter, and gives their names. */
function leaveCopies(folder: string, ...names: string[]): string[] {
  mkdirSync(folder, { recursive: true });
  names.forEach((name: string): void => writeFileSync(join(folder, name), ""));

  return names;
}

/** Lets the test act at the moment at which SQLite has written the copy and nothing has looked at it yet. */
function beforeTheCheck(act: (file: string) => void): void {
  const connections: Prepares = DatabaseSync.prototype;
  const prepare: Prepares["prepare"] = connections.prepare;
  const spy: MockInstance = vi.spyOn(DatabaseSync.prototype, "prepare").mockImplementation(function (
    this: DatabaseSync,
    sql: string,
  ): StatementSync {
    const file: string = String(this.location());
    if (sql.startsWith("PRAGMA quick_check") && file.endsWith(".unfinished")) {
      act(file);
    }

    return prepare.call(this, sql);
  });
  onTestFinished((): void => {
    spy.mockRestore();
  });
}

function writeThroughAnotherConnection(databaseFile: string): void {
  const other = new DatabaseSync(databaseFile);
  try {
    other.exec("INSERT INTO parcel VALUES ('too late')");
  } finally {
    other.close();
  }
}

/** Takes away the right to change what is in a folder. The user of the tests has to be an ordinary one for that. */
function closeUntilTheTestEnds(folder: string, mode: number = 0o500): void {
  chmodSync(folder, mode);
  onTestFinished((): void => chmodSync(folder, 0o700));
}

/** Leaves damage that SQLite opens the file with and that only a look at all pages finds. */
function emptyTheLastPage(file: string): void {
  const bytes: Buffer = readFileSync(file);
  writeFileSync(file, bytes.fill(0, bytes.length - PAGE_IN_BYTES));
}

/** Leaves a row that its index does not know, which SQLite copies as it is. The index is out of sight for a moment. */
function loseAnEntryOfAnIndex(databaseFile: string): void {
  const database = new DatabaseSync(databaseFile, { defensive: false });
  database.exec("CREATE INDEX parcel_by_label ON parcel (label); PRAGMA writable_schema = ON");
  const index: Record<string, SQLOutputValue> =
    database.prepare("SELECT * FROM sqlite_schema WHERE type = 'index'").get() ?? {};
  database.exec("DELETE FROM sqlite_schema WHERE type = 'index'");
  database.close();
  const other = new DatabaseSync(databaseFile, { defensive: false });
  other.exec("INSERT INTO parcel VALUES ('a lamp'); PRAGMA writable_schema = ON");
  other.prepare("INSERT INTO sqlite_schema VALUES (?, ?, ?, ?, ?)").run(...Object.values(index));
  other.close();
}

function setVersion(file: string, version: number): void {
  const database = new DatabaseSync(file);
  database.exec(`PRAGMA user_version = ${version}`);
  database.close();
}

function versionIn(file: string): unknown {
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    return database.prepare("PRAGMA user_version").get()?.user_version;
  } finally {
    database.close();
  }
}

function contentsOf(file: string): { version: unknown; labels: unknown[] } {
  const database = new DatabaseSync(file, { readOnly: true });
  try {
    const labels: unknown[] = database
      .prepare("SELECT label FROM parcel")
      .all()
      .map(({ label }: Record<string, unknown>): unknown => label);

    return { version: versionIn(file), labels };
  } finally {
    database.close();
  }
}

function backupError(reason: string): unknown {
  return expect.objectContaining({ name: "BackupError", message: expect.stringContaining(reason) as unknown });
}

function notDone(message: string): unknown {
  return expect.objectContaining({
    name: "BackupFolderError",
    message,
    cause: expect.objectContaining({ code: "EACCES" }) as unknown,
  });
}
