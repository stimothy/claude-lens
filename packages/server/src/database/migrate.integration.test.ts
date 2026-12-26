import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { aBackupOf } from "./backup/database-backup.test-helper";
import { migrate } from "./migrate";
import { Migration } from "./migration";
import { MigrationError } from "./migration-error";
import { interceptStatement } from "./statement-interception.test-helper";

const CREATE_PARCELS: Migration = {
  description: "create the parcels",
  sql: "CREATE TABLE parcel (id INTEGER PRIMARY KEY) STRICT; INSERT INTO parcel VALUES (1);",
};
const CREATE_LABELS: Migration = {
  description: "create the labels, which need the parcels",
  sql: `
    CREATE TABLE label (
      id INTEGER PRIMARY KEY,
      parcel_id INTEGER NOT NULL REFERENCES parcel (id) ON DELETE CASCADE
    ) STRICT;
    INSERT INTO label SELECT id, id FROM parcel;
  `,
};
const FAILS_HALFWAY: Migration = {
  description: "fail halfway",
  sql: "CREATE TABLE half (id INTEGER PRIMARY KEY) STRICT; INSERT INTO missing VALUES (1);",
};

test("migrations run in their order, and each runs only once", (): void => {
  const database: DatabaseSync = emptyDatabase();

  migrate(database, [CREATE_PARCELS]);
  migrate(database, [CREATE_PARCELS, CREATE_LABELS], aBackupOf(database));
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect(versionOf(database)).toBe(2);
  expect(idsIn(database, "parcel")).toEqual([1]);
  expect(idsIn(database, "label")).toEqual([1]);
});

test("a migration that fails undoes every migration that ran with it", (): void => {
  const database: DatabaseSync = emptyDatabase();
  migrate(database, [CREATE_PARCELS]);

  expect((): void => migrate(database, [CREATE_PARCELS, CREATE_LABELS, FAILS_HALFWAY], aBackupOf(database))).toThrow(
    migrationErrorCausedBy("no such table: missing", "Migration 3 (fail halfway) failed."),
  );

  expect(versionOf(database)).toBe(1);
  expect(tablesOf(database)).toEqual(["parcel"]);
});

test("a migration that ends the transaction as it fails is reported like any other", (): void => {
  const database: DatabaseSync = emptyDatabase();
  const endsTheTransaction: Migration = {
    description: "insert a parcel twice",
    sql: "INSERT OR ROLLBACK INTO parcel VALUES (1);",
  };

  expect((): void => migrate(database, [CREATE_PARCELS, endsTheTransaction], aBackupOf(database))).toThrow(
    migrationErrorCausedBy("UNIQUE constraint failed: parcel.id", "Migration 2 (insert a parcel twice) failed."),
  );
});

test.each(["PRAGMA user_version", "COMMIT"])(
  "a migration is undone when the last steps of its transaction fail: %s",
  (lastStep: string): void => {
    const database: DatabaseSync = emptyDatabase();
    interceptStatement(database, lastStep, (): void => {
      throw new Error("disk I/O error");
    });

    expect((): void => migrate(database, [CREATE_PARCELS])).toThrow("disk I/O error");

    expect(tablesOf(database)).toEqual([]);
  },
);

test("a connection that waits for another one finds its migrations done", (): void => {
  const databaseFile: string = join(temporaryFolder(), "history.db");
  const firstConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  const secondConnection: DatabaseSync = connectUntilTheTestEnds(databaseFile);
  interceptStatement(secondConnection, "BEGIN IMMEDIATE", (runStatement: () => void): void => {
    migrate(firstConnection, [CREATE_PARCELS]);
    runStatement();
  });

  migrate(secondConnection, [CREATE_PARCELS]);

  expect(idsIn(secondConnection, "parcel")).toEqual([1]);
});

test("a table can be rebuilt without losing the rows that refer to it", (): void => {
  const database: DatabaseSync = emptyDatabase();
  const rebuildParcels: Migration = {
    description: "give the parcels a weight",
    sql: `
      CREATE TABLE new_parcel (id INTEGER PRIMARY KEY, weight INTEGER) STRICT;
      INSERT INTO new_parcel (id) SELECT id FROM parcel;
      DROP TABLE parcel;
      ALTER TABLE new_parcel RENAME TO parcel;
    `,
  };
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  migrate(database, [CREATE_PARCELS, CREATE_LABELS, rebuildParcels], aBackupOf(database));

  expect(idsIn(database, "label")).toEqual([1]);
});

test("a migration that leaves a row referring to nothing is undone", (): void => {
  const database: DatabaseSync = emptyDatabase();
  const loseParcels: Migration = { description: "lose the parcels", sql: "DELETE FROM parcel;" };
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect((): void => migrate(database, [CREATE_PARCELS, CREATE_LABELS, loseParcels], aBackupOf(database))).toThrow(
    MigrationError,
  );

  expect(versionOf(database)).toBe(2);
  expect(idsIn(database, "parcel")).toEqual([1]);
});

test("a database that is up to date is not checked again", (): void => {
  const database: DatabaseSync = emptyDatabase();
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);
  database.exec("PRAGMA foreign_keys = OFF; DELETE FROM parcel");

  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect(idsIn(database, "label")).toEqual([1]);
});

test("a reference that SQLite cannot check is reported as a failed migration", (): void => {
  const database: DatabaseSync = emptyDatabase();
  const refersToNoKey: Migration = {
    description: "refer to a column that is not unique",
    sql: "CREATE TABLE shelf (place INTEGER) STRICT; CREATE TABLE box (place INTEGER REFERENCES shelf (place)) STRICT;",
  };

  expect((): void => migrate(database, [refersToNoKey])).toThrow(
    migrationErrorCausedBy(
      'foreign key mismatch - "box" referencing "shelf"',
      "The references between the tables cannot be checked after the migrations.",
    ),
  );

  expect(tablesOf(database)).toEqual([]);
});

test("foreign keys are enforced after migrating, also after a failure", (): void => {
  const migrated: DatabaseSync = emptyDatabase();
  const failed: DatabaseSync = emptyDatabase();

  migrate(migrated, [CREATE_PARCELS]);
  expect((): void => migrate(failed, [FAILS_HALFWAY])).toThrow(MigrationError);

  expect(migrated.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
  expect(failed.prepare("PRAGMA foreign_keys").get()).toEqual({ foreign_keys: 1 });
});

test("a database that is newer than the code is refused", (): void => {
  const database: DatabaseSync = emptyDatabase();
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect((): void => migrate(database, [CREATE_PARCELS])).toThrow(
    expect.objectContaining({
      name: "DatabaseNewerThanCodeError",
      message:
        "The database is at version 2, but this code knows only version 1. Update claude-lens and build it again.",
    }),
  );
});

function emptyDatabase(): DatabaseSync {
  return connectUntilTheTestEnds(join(temporaryFolder(), "history.db"));
}

function connectUntilTheTestEnds(databaseFile: string): DatabaseSync {
  const database = new DatabaseSync(databaseFile);
  onTestFinished((): void => database.close());

  return database;
}

/** Checks the cause as well, which an error passed to `toThrow` does not. */
function migrationErrorCausedBy(causeMessage: string, message: string): unknown {
  return expect.objectContaining({
    name: "MigrationError",
    message,
    cause: expect.objectContaining({ message: causeMessage }) as unknown,
  });
}

function versionOf(database: DatabaseSync): SQLOutputValue | undefined {
  return database.prepare("PRAGMA user_version").get()?.user_version;
}

function idsIn(database: DatabaseSync, table: "label" | "parcel"): (SQLOutputValue | undefined)[] {
  return database
    .prepare(`SELECT id FROM ${table} ORDER BY id`)
    .all()
    .map((row: Record<string, SQLOutputValue>): SQLOutputValue | undefined => row.id);
}

function tablesOf(database: DatabaseSync): (SQLOutputValue | undefined)[] {
  return database
    .prepare("SELECT name FROM sqlite_schema WHERE type = 'table' ORDER BY name")
    .all()
    .map((row: Record<string, SQLOutputValue>): SQLOutputValue | undefined => row.name);
}
