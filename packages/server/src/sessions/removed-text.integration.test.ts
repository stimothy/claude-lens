import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { emptyStore, Store } from "./history.test-helper";
import { anAgentFile, aSection, aTitle, aTurn } from "./transcript-section.test-helper";

const LINE = "made-up text to be removed";
// Fits into a page of the database with other rows, so that the page stays in use.
const SHORT_TEXT: string = `${LINE}\n`.repeat(20);
// Longer than a page of the database, so that most of it stands in pages of its own, which become free with it.
const LONG_TEXT: string = `${LINE}\n`.repeat(1000);

test.each<[string, (store: Store) => void, (store: Store) => void]>([
  ["a long prompt that is erased", promptOf(LONG_TEXT), promptOf(null)],
  ["a long prompt that is replaced", promptOf(LONG_TEXT), promptOf("Bake a cake")],
  ["a short text that is erased", titleOf(SHORT_TEXT), titleOf(null)],
  ["a short text that is replaced", titleOf(SHORT_TEXT), titleOf("Cakes")],
  ["a description of an agent that is erased", descriptionOf(SHORT_TEXT), descriptionOf(null)],
])(
  "nothing of %s is left in the database file once the log was moved into it",
  (_case: string, saveText: (store: Store) => void, removeText: (store: Store) => void): void => {
    const store: Store = emptyStore();
    saveText(store);
    const wasInTheFile: boolean = fileHoldsTheText(store.database);

    removeText(store);

    expect(wasInTheFile).toBe(true);
    expect(fileHoldsTheText(store.database)).toBe(false);
  },
);

function promptOf(initialText: string | null): (store: Store) => void {
  return ({ repository }: Store): void => repository.save(aSection({ turns: [aTurn({ initialText })] }));
}

function titleOf(title: string | null): (store: Store) => void {
  return ({ repository }: Store): void => repository.save(aSection({ titles: [aTitle({ title })] }));
}

function descriptionOf(description: string | null): (store: Store) => void {
  return ({ repository }: Store): void => repository.saveAgentFiles([anAgentFile({ description })]);
}

function fileHoldsTheText(database: DatabaseSync): boolean {
  database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const databaseFile: string | null = database.location();
  if (databaseFile === null) {
    throw new Error("The database has no file.");
  }

  return readFileSync(databaseFile).includes(LINE);
}
