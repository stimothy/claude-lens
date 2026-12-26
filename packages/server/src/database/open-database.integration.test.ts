import { copyFileSync, readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { expect, onTestFinished, test, vi } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { openDatabase } from "./open-database";
import { interceptStatement } from "./statement-interception.test-helper";

const NEWER_VERSION = 1_000_000;
const HISTORY_TABLES: string[] = [
  "agent",
  "api_call",
  "api_error",
  "api_request",
  "compaction",
  "cost_total",
  "message",
  "model_cost",
  "reading_problem",
  "recap",
  "session",
  "session_origin",
  "session_title",
  "session_worktree",
  "tool_call",
  "transcript_file",
  "turn",
  "turn_end",
];
// Codes of SQLite: another connection recovers the log, and the disk fails.
const SQLITE_BUSY_RECOVERY = 261;
const SQLITE_IOERR = 10;
// What SQLite answers for the full setting. 2 would be FAST, which leaves the pages that become free as they are.
const FULL_OVERWRITING = 1;

test("a new database keeps what is stored in it until it is opened again", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const firstTime: DatabaseSync = openDatabase(databaseFile);
  firstTime.exec("CREATE TABLE parcel (id INTEGER PRIMARY KEY) STRICT; INSERT INTO parcel VALUES (7);");
  firstTime.close();

  const secondTime: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(secondTime.prepare("SELECT id FROM parcel").all()).toEqual([{ id: 7 }]);
});

test("an open database can be read while it is written, waits a moment for a lock and enforces foreign keys", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");

  const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(database.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
  expect(lockWaitOf(database)).toBe(250);
  expect(database.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
});

test("the caller can set how long an open database waits for a lock", (): void => {
  const database: DatabaseSync = openUntilTheTestEnds(join(temporaryFolder(), "history.db"), 7);

  expect(lockWaitOf(database)).toBe(7);
});

test("the log is moved into the database file in small parts, which each hold the server up only shortly", (): void => {
  const database: DatabaseSync = openUntilTheTestEnds(join(temporaryFolder(), "history.db"));

  expect(database.prepare("PRAGMA wal_autocheckpoint").get()).toEqual({ wal_autocheckpoint: 200 });
});

test.each<[string, (databaseFile: string) => void]>([
  ["is new", (): void => undefined],
  ["was opened before", (databaseFile: string): void => openDatabase(databaseFile).close()],
  ["is recovered from a first migration that was cut off", leaveInterruptedWrite],
])(
  "a connection overwrites all that is removed, also during a migration, when the database %s",
  (_case: string, prepareFile: (databaseFile: string) => void): void => {
    const databaseFile: string = join(temporaryFolder(), "history.db");
    prepareFile(databaseFile);
    const duringMigrations: unknown[] = [];
    interceptStatement(
      DatabaseSync.prototype,
      "BEGIN IMMEDIATE",
      (runStatement: () => void, _attempt: number, connection: DatabaseSync): void => {
        duringMigrations.push(overwritingOf(connection));
        runStatement();
      },
    );

    const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

    expect(duringMigrations).toEqual([FULL_OVERWRITING]);
    expect(overwritingOf(database)).toBe(FULL_OVERWRITING);
  },
);

test("the opening waits for another connection that writes to the database", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const waits: unknown[] = [];
  interceptStatement(
    DatabaseSync.prototype,
    "BEGIN IMMEDIATE",
    (runStatement: () => void, _attempt: number, connection: DatabaseSync): void => {
      waits.push(lockWaitOf(connection));
      runStatement();
    },
  );

  openUntilTheTestEnds(databaseFile);

  expect(waits).toEqual([5000]);
});

test("the switch to write-ahead logging waits for another connection's lock for the time that is left", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const otherConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  const waits: unknown[] = [];
  stopTheClockUntilTheTestEnds();
  interceptStatement(
    DatabaseSync.prototype,
    "PRAGMA journal_mode",
    (runStatement: () => void, attempt: number, connection: DatabaseSync): void => {
      waits.push(lockWaitOf(connection));
      vi.advanceTimersByTime(1000);
      if (attempt === 1) {
        otherConnection.exec("BEGIN IMMEDIATE");
      }
      runStatement();
    },
  );
  // The other connection is done only once the opening waits, so an opening that only tries again finds it locked.
  interceptStatement(
    DatabaseSync.prototype,
    "BEGIN EXCLUSIVE",
    (runStatement: () => void, _attempt: number, connection: DatabaseSync): void => {
      waits.push(lockWaitOf(connection));
      vi.advanceTimersByTime(1000);
      otherConnection.exec("COMMIT");
      runStatement();
    },
  );

  const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(waits).toEqual([5000, 4000, 3000]);
  expect(lockWaitOf(database)).toBe(250);
  expect(database.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
});

test("a database that stays locked is given up after 5 seconds", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const otherConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  let secondsPassed = 0;
  stopTheClockUntilTheTestEnds();
  interceptStatement(
    DatabaseSync.prototype,
    "PRAGMA journal_mode",
    (runStatement: () => void, attempt: number): void => {
      vi.advanceTimersByTime(1000);
      secondsPassed = attempt;
      // Lets go of the lock long after the limit, so that code without one fails the test and does not run without end.
      if (attempt <= 20) {
        runWhileWriting(otherConnection, runStatement);
      }
    },
  );

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow("database is locked");

  expect(secondsPassed).toBe(5);
});

test("a switch that meets another kind of lock is tried again", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  failTheFirstSwitchWith(sqliteError("database is locked", SQLITE_BUSY_RECOVERY));

  const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(database.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
});

test.each([sqliteError("disk I/O error", SQLITE_IOERR), new Error("something else")])(
  "a switch that fails for another reason than a lock is not tried again: %s",
  (error: Error): void => {
    const databaseFile: string = join(temporaryFolder(), "history.db");
    failTheFirstSwitchWith(error);

    expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(error);
  },
);

test("a database whose first migration was cut off is recovered and opened", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveInterruptedWrite(databaseFile);

  const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(tablesOf(database)).toEqual(HISTORY_TABLES);
});

test("a database that is newer than the code is refused without a change to it or to its log", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveNewerDatabaseWithLog(databaseFile);
  const databaseBefore: Buffer = readFileSync(databaseFile);
  const logBefore: Buffer = readFileSync(`${databaseFile}-wal`);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  expect(readFileSync(databaseFile).equals(databaseBefore)).toBe(true);
  expect(readFileSync(`${databaseFile}-wal`).equals(logBefore)).toBe(true);
});

test("a newer database is refused as such while another connection writes to it", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveNewerDatabaseWithLog(databaseFile);
  const otherConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);

  otherConnection.exec("BEGIN IMMEDIATE");

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);
});

test("a newer database whose last write was cut off is recovered and refused", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  leaveInterruptedWrite(databaseFile, `CREATE TABLE label (id INTEGER); PRAGMA user_version = ${NEWER_VERSION}`);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  const database: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  expect(database.prepare("PRAGMA user_version").get()).toEqual({ user_version: NEWER_VERSION });
  expect(database.prepare("SELECT name FROM sqlite_schema").all()).toEqual([{ name: "label" }]);
});

test("a database that is refused is closed", (): void => {
  const folder: string = temporaryFolder();
  const databaseFile: string = join(folder, "history.db");
  leaveNewerDatabaseWithLog(databaseFile);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  expect(filesAfterTheLastConnection(folder)).toEqual(["history.db"]);
});

test("a database that another connection makes newer during the opening is refused and closed", (): void => {
  const folder: string = temporaryFolder();
  const databaseFile: string = join(folder, "history.db");
  openDatabase(databaseFile).close();
  migrateToNewerVersionDuringTheStart(databaseFile);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  expect(filesAfterTheLastConnection(folder)).toEqual(["history.db"]);
});

test("a database that is refused during the opening keeps its settings", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  migrateToNewerVersionDuringTheStart(databaseFile);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  const database: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  expect(database.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "delete" });
});

function openUntilTheTestEnds(databaseFile: string, lockWait?: number): DatabaseSync {
  const database: DatabaseSync = openDatabase(databaseFile, lockWait === undefined ? {} : { lockWait });
  onTestFinished((): void => database.close());

  return database;
}

function connectUntilTheTestEnds(databaseFile: string): DatabaseSync {
  const database = new DatabaseSync(databaseFile);
  onTestFinished((): void => database.close());

  return database;
}

function tablesOf(database: DatabaseSync): (SQLOutputValue | undefined)[] {
  return database
    .prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name")
    .all()
    .map((row: Record<string, SQLOutputValue>): SQLOutputValue | undefined => row.name);
}

function overwritingOf(connection: DatabaseSync): unknown {
  return connection.prepare("PRAGMA secure_delete").get()?.secure_delete;
}

function lockWaitOf(connection: DatabaseSync): unknown {
  return connection.prepare("PRAGMA busy_timeout").get()?.timeout;
}

function sqliteError(message: string, errcode: number): Error {
  return Object.assign(new Error(message), { errcode });
}

function failTheFirstSwitchWith(error: Error): void {
  interceptStatement(
    DatabaseSync.prototype,
    "PRAGMA journal_mode",
    (runStatement: () => void, attempt: number): void => {
      if (attempt === 1) {
        throw error;
      }
      runStatement();
    },
  );
}

function migrateToNewerVersionDuringTheStart(databaseFile: string): void {
  interceptStatement(DatabaseSync.prototype, "BEGIN IMMEDIATE", (runStatement: () => void): void => {
    const otherConnection = new DatabaseSync(databaseFile);
    otherConnection.exec(`PRAGMA user_version = ${NEWER_VERSION}`);
    otherConnection.close();
    runStatement();
  });
}

/** Lets the time that the code measures pass only when the test says so. */
function stopTheClockUntilTheTestEnds(): void {
  vi.useFakeTimers({ toFake: ["performance"] });
  onTestFinished((): void => {
    vi.useRealTimers();
  });
}

function runWhileWriting(otherConnection: DatabaseSync, action: () => void): void {
  otherConnection.exec("BEGIN IMMEDIATE");
  try {
    action();
  } finally {
    otherConnection.exec("COMMIT");
  }
}

/** Leaves the files of a newer server that was killed, whose last changes are only in the log. */
function leaveNewerDatabaseWithLog(databaseFile: string): void {
  const runningFile: string = join(temporaryFolder(), "running.db");
  const running = new DatabaseSync(runningFile);
  running.exec(`PRAGMA journal_mode = WAL; CREATE TABLE parcel (id INTEGER); PRAGMA user_version = ${NEWER_VERSION}`);
  copyFileSync(runningFile, databaseFile);
  copyFileSync(`${runningFile}-wal`, `${databaseFile}-wal`);
  running.close();
}

/** Leaves the files of a server that was killed while it added a table, with the journal that undoes this. */
function leaveInterruptedWrite(databaseFile: string, earlierStatements: string = ""): void {
  const runningFile: string = join(temporaryFolder(), "running.db");
  const running = new DatabaseSync(runningFile);
  running.exec(earlierStatements);
  // With so little memory, SQLite writes to the file before the transaction ends.
  running.exec("PRAGMA cache_size = 1; BEGIN IMMEDIATE; CREATE TABLE parcel (label TEXT)");
  running.prepare("INSERT INTO parcel VALUES (?)").run("x".repeat(100_000));
  copyFileSync(runningFile, databaseFile);
  copyFileSync(`${runningFile}-journal`, `${databaseFile}-journal`);
  running.close();
}

/** Uses the database once more. SQLite removes its log only when no other connection is left open. */
function filesAfterTheLastConnection(folder: string): string[] {
  const lastConnection = new DatabaseSync(join(folder, "history.db"));
  lastConnection.prepare("SELECT name FROM sqlite_schema").all();
  lastConnection.close();

  return readdirSync(folder);
}
