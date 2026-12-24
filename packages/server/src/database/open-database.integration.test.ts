import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { DatabaseSync } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { openDatabase } from "./open-database";

test("a new database keeps what is stored in it until it is opened again", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const firstTime: DatabaseSync = openDatabase(databaseFile);
  firstTime.exec("CREATE TABLE parcel (id INTEGER PRIMARY KEY) STRICT; INSERT INTO parcel VALUES (7);");
  firstTime.close();

  const secondTime: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(secondTime.prepare("SELECT id FROM parcel").all()).toEqual([{ id: 7 }]);
});

test("an open database can be read while it is written, waits for a lock and enforces foreign keys", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");

  const database: DatabaseSync = openUntilTheTestEnds(databaseFile);

  expect(database.prepare("PRAGMA journal_mode").get()).toEqual({ journal_mode: "wal" });
  expect(database.prepare("PRAGMA busy_timeout").get()).toEqual({ timeout: 5000 });
  expect(database.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
});

test("a database that is newer than the code is refused and left as it was", (): void => {
  const folder: string = temporaryFolder();
  const databaseFile: string = join(folder, "history.db");
  const newerDatabase = new DatabaseSync(databaseFile);
  newerDatabase.exec("PRAGMA user_version = 1000000");
  newerDatabase.close();
  const contentBefore: Buffer = readFileSync(databaseFile);

  expect((): DatabaseSync => openDatabase(databaseFile)).toThrow(DatabaseNewerThanCodeError);

  expect(readFileSync(databaseFile).equals(contentBefore)).toBe(true);
  expect(readdirSync(folder)).toEqual(["history.db"]);
});

function openUntilTheTestEnds(databaseFile: string): DatabaseSync {
  const database: DatabaseSync = openDatabase(databaseFile);
  onTestFinished((): void => database.close());

  return database;
}
