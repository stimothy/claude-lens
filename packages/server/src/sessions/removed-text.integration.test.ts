import { readFileSync } from "node:fs";
import { DatabaseSync } from "node:sqlite";
import { expect, test } from "vitest";

import { emptyStore, Store } from "./history.test-helper";
import { TranscriptSection } from "./transcript-section";
import { aSection, aTitle, aTurn } from "./transcript-section.test-helper";

const LINE = "made-up text to be removed";
// Fits into a page of the database with other rows, so that the page stays in use.
const SHORT_TEXT: string = `${LINE}\n`.repeat(20);
// Longer than a page of the database, so that most of it stands in pages of its own, which become free with it.
const LONG_TEXT: string = `${LINE}\n`.repeat(1000);

test.each<[string, TranscriptSection, TranscriptSection]>([
  ["a long prompt that is erased", promptOf(LONG_TEXT), promptOf(null)],
  ["a long prompt that is replaced", promptOf(LONG_TEXT), promptOf("Bake a cake")],
  ["a short text that is erased", titleOf(SHORT_TEXT), titleOf(null)],
  ["a short text that is replaced", titleOf(SHORT_TEXT), titleOf("Cakes")],
])(
  "nothing of %s is left in the database file once the log was moved into it",
  (_case: string, first: TranscriptSection, second: TranscriptSection): void => {
    const { database, repository }: Store = emptyStore();
    repository.save(first);
    const wasInTheFile: boolean = fileHoldsTheText(database);

    repository.save(second);

    expect(wasInTheFile).toBe(true);
    expect(fileHoldsTheText(database)).toBe(false);
  },
);

function promptOf(initialText: string | null): TranscriptSection {
  return aSection({ turns: [aTurn({ initialText })] });
}

function titleOf(title: string | null): TranscriptSection {
  return aSection({ titles: [aTitle({ title })] });
}

function fileHoldsTheText(database: DatabaseSync): boolean {
  database.exec("PRAGMA wal_checkpoint(TRUNCATE)");
  const databaseFile: string | null = database.location();
  if (databaseFile === null) {
    throw new Error("The database has no file.");
  }

  return readFileSync(databaseFile).includes(LINE);
}
