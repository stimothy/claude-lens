import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { inWriteTransaction } from "./write-transaction";

test("what is written in a transaction is kept when it ends", (): void => {
  const database: DatabaseSync = databaseWithParcels();

  inWriteTransaction(database, (): void => {
    database.exec("INSERT INTO parcel VALUES (1)");
  });

  expect(database.isTransaction).toBe(false);
  expect(parcelsIn(database)).toEqual([1]);
});

test.each([
  ["another error", "INSERT INTO missing VALUES (1)", "no such table: missing"],
  [
    "an error for which SQLite undoes it itself",
    "INSERT OR ROLLBACK INTO parcel VALUES (1)",
    "UNIQUE constraint failed",
  ],
])("everything written in a transaction is undone by %s", (_kind: string, failing: string, message: string): void => {
  const database: DatabaseSync = databaseWithParcels();

  expect((): void =>
    inWriteTransaction(database, (): void => {
      database.exec("INSERT INTO parcel VALUES (1)");
      database.exec(failing);
    }),
  ).toThrow(message);

  expect(database.isTransaction).toBe(false);
  expect(parcelsIn(database)).toEqual([]);
});

test("nobody else can write from the start of a transaction, before it has written anything", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const database: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  const otherConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);

  inWriteTransaction(database, (): void => {
    expect((): void => otherConnection.exec("BEGIN IMMEDIATE")).toThrow("database is locked");
  });

  expect((): void => otherConnection.exec("BEGIN IMMEDIATE")).not.toThrow();
});

test("a transaction inside another one is refused and leaves the outer one to go on", (): void => {
  const database: DatabaseSync = databaseWithParcels();

  inWriteTransaction(database, (): void => {
    database.exec("INSERT INTO parcel VALUES (1)");
    expect((): void => inWriteTransaction(database, (): void => undefined)).toThrow("within a transaction");
  });

  expect(parcelsIn(database)).toEqual([1]);
});

function databaseWithParcels(): DatabaseSync {
  const database: DatabaseSync = connectUntilTheTestEnds(join(temporaryFolder(), "history.db"));
  database.exec("CREATE TABLE parcel (id INTEGER PRIMARY KEY) STRICT");

  return database;
}

function connectUntilTheTestEnds(databaseFile: string): DatabaseSync {
  const database = new DatabaseSync(databaseFile);
  onTestFinished((): void => database.close());

  return database;
}

function parcelsIn(database: DatabaseSync): (SQLOutputValue | undefined)[] {
  return database
    .prepare("SELECT id FROM parcel ORDER BY id")
    .all()
    .map((row: Record<string, SQLOutputValue>): SQLOutputValue | undefined => row.id);
}
