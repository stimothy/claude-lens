import { expect, onTestFinished, test } from "vitest";

import { lockElsewhere } from "../database/write-lock.test-helper";
import { HistoryRefusalError } from "./history-refusal-error";
import { HistoryUnavailableError } from "./history-unavailable-error";
import { contentsOf, emptyStore, Store } from "./history.test-helper";
import { TranscriptSection } from "./transcript-section";
import { aFullSection, anAgentFile, aRecap, aSection } from "./transcript-section.test-helper";

const SAVE_SECTION: Work = ({ repository }: Store): void => repository.save(aFullSection());
const SAVE_AGENT_FILE: Work = ({ repository }: Store): void => repository.saveAgentFiles([anAgentFile()]);
const SAVE_LONG_TEXT: Work = ({ repository }: Store): void =>
  repository.save(aSection({ recaps: [aRecap({ text: "x".repeat(100_000) })] }));
const FIND_PROGRESS: Work = ({ repository }: Store): unknown => repository.progressOf("41");

type Work = (store: Store) => unknown;

test.each<[string, Work, Work, string]>([
  ["a section meets a locked database", lock, SAVE_SECTION, "database is locked"],
  ["the file of an agent meets a locked database", lock, SAVE_AGENT_FILE, "database is locked"],
  ["a section meets a full disk", leaveNoRoom, SAVE_LONG_TEXT, "database or disk is full"],
  ["a section meets a missing table", removeProgress, SAVE_SECTION, "SQL logic error"],
  ["a progress is looked for in a missing table", removeProgress, FIND_PROGRESS, "SQL logic error"],
  ["a section meets a closed database", close, SAVE_SECTION, "the database is closed"],
])("the history is unavailable when %s", (_case: string, spoil: Work, use: Work, reason: string): void => {
  const store: Store = emptyStore();
  spoil(store);

  const thrown: unknown = errorOf((): unknown => use(store));

  expect(thrown).toBeInstanceOf(HistoryUnavailableError);
  expect(thrown).toMatchObject({ message: `The history cannot be reached: ${reason}.` });
});

test("a section that the tables refuse is told apart from a failure of the history, and nothing of it is saved", (): void => {
  const store: Store = emptyStore();
  const before: unknown = contentsOf(store.database);
  const refusedSection: TranscriptSection = aSection({ recaps: [aRecap({ time: new Date(NaN) })] });

  const thrown: unknown = errorOf((): void => store.repository.save(refusedSection));

  expect(thrown).toBeInstanceOf(HistoryRefusalError);
  // The number says which kind of constraint was broken: that of a value that may not be missing.
  expect(thrown).toMatchObject({
    code: "1299",
    message: "The history refuses what was to be saved: constraint failed.",
  });
  expect(contentsOf(store.database)).toEqual(before);
});

function close({ database }: Store): void {
  database.close();
  // What closes the database at the end of the test runs after this and needs it open.
  onTestFinished((): void => database.open());
}

function leaveNoRoom({ database }: Store): void {
  database.exec("PRAGMA max_page_count = 1");
}

function lock({ database }: Store): void {
  lockElsewhere(database);
}

function removeProgress({ database }: Store): void {
  database.exec("DROP TABLE transcript_file");
}

function errorOf(work: () => unknown): unknown {
  try {
    work();
  } catch (error: unknown) {
    return error;
  }

  throw new Error("The work was expected to fail.");
}
