import { join } from "node:path";
import { DatabaseSync, SQLOutputValue } from "node:sqlite";
import { expect, onTestFinished, test } from "vitest";

import { temporaryFolder } from "../configuration/temporary-folder.test-helper";
import { DatabaseNewerThanCodeError } from "./database-newer-than-code-error";
import { migrate } from "./migrate";
import { Migration } from "./migration";
import { MigrationError } from "./migration-error";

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
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect(versionOf(database)).toBe(2);
  expect(idsIn(database, "parcel")).toEqual([1]);
  expect(idsIn(database, "label")).toEqual([1]);
});

test("a migration that fails undoes every migration that ran with it", (): void => {
  const database: DatabaseSync = emptyDatabase();
  migrate(database, [CREATE_PARCELS]);

  expect((): void => migrate(database, [CREATE_PARCELS, CREATE_LABELS, FAILS_HALFWAY])).toThrow(
    new MigrationError("Migration 3 (fail halfway) failed."),
  );

  expect(versionOf(database)).toBe(1);
  expect(tablesOf(database)).toEqual(["parcel"]);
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

  migrate(database, [CREATE_PARCELS, CREATE_LABELS, rebuildParcels]);

  expect(idsIn(database, "label")).toEqual([1]);
});

test("a migration that leaves a row referring to nothing is undone", (): void => {
  const database: DatabaseSync = emptyDatabase();
  const loseParcels: Migration = { description: "lose the parcels", sql: "DELETE FROM parcel;" };
  migrate(database, [CREATE_PARCELS, CREATE_LABELS]);

  expect((): void => migrate(database, [CREATE_PARCELS, CREATE_LABELS, loseParcels])).toThrow(MigrationError);

  expect(versionOf(database)).toBe(2);
  expect(idsIn(database, "parcel")).toEqual([1]);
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

  expect((): void => migrate(database, [CREATE_PARCELS])).toThrow(new DatabaseNewerThanCodeError(2, 1));
});

function emptyDatabase(): DatabaseSync {
  const database = new DatabaseSync(join(temporaryFolder(), "history.db"));
  onTestFinished((): void => database.close());

  return database;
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
