import { expect, test } from "vitest";

import { emptyStore, namedContentsOf, Store } from "../../../sessions/history.test-helper";
import { savingService } from "../../../sessions/session-service.test-helper";
import { readAroundOthers, readInTurns, readLineByLine, readWhole, Transcript } from "../made-up-reading.test-helper";
import { BRANCH, BRANCH_OF_THE_BRANCH, BRANCH_WITH_IDS_OF_ITS_OWN, ORIGINAL } from "./made-up-branch.test-helper";

// Each begins with the original, so that the same files in the other order begin with a branch.
const FOLDERS: Folder[] = [
  { folder: "a session and its branch", files: [ORIGINAL.main, ...ORIGINAL.agents, ...BRANCH.agents, BRANCH.main] },
  { folder: "a branch whose copies have IDs of their own", files: [ORIGINAL.main, BRANCH_WITH_IDS_OF_ITS_OWN] },
  {
    folder: "a branch of a branch that names the first original",
    files: [ORIGINAL.main, BRANCH.main, BRANCH_OF_THE_BRANCH],
  },
];

const READINGS: Reading[] = [
  { reading: "takes the last branch first", read: backwards(readWhole) },
  { reading: "stops after every line", read: readLineByLine },
  { reading: "takes the last branch first and stops after every line", read: backwards(readLineByLine) },
  { reading: "takes the files in turns, line by line", read: readInTurns },
  { reading: "takes them in turns with the last branch first", read: backwards(readInTurns) },
  {
    reading: "comes twice",
    read: (store: Store, files: Transcript[]): void => {
      backwards(readWhole)(store, files);
      backwards(readWhole)(store, files);
    },
  },
];

type ReadFiles = (store: Store, files: Transcript[]) => void;
type History = Record<string, string[]>;

interface Folder {
  folder: string;
  files: Transcript[];
}

interface Reading {
  reading: string;
  read: ReadFiles;
}

test.each(
  FOLDERS.flatMap((folder: Folder): (Folder & Reading)[] =>
    READINGS.map((reading: Reading): Folder & Reading => ({ ...folder, ...reading })),
  ),
)("a reading of $folder that $reading gives the same history", ({ files, read }: Folder & Reading): void => {
  const expected: History = historyAfter((store: Store): void => readWhole(store, files));

  const history: History = historyAfter((store: Store): void => read(store, files));

  expect(history).toEqual(expected);
});

test.each(
  FOLDERS.flatMap((folder: Folder): (Folder & { stopped: Transcript })[] =>
    folder.files
      .filter(({ file }: Transcript): boolean => file.agentId === null)
      .map((stopped: Transcript): Folder & { stopped: Transcript } => ({ ...folder, stopped })),
  ),
)(
  "a stop between any two rows of $stopped.file.sessionId while the rest of $folder is read changes nothing",
  ({ files, stopped }: Folder & { stopped: Transcript }): void => {
    const others: Transcript[] = files.filter((file: Transcript): boolean => file !== stopped).toReversed();
    const expected: History = historyAfter((store: Store): void => readWhole(store, files));

    for (let stop = 1; stop < stopped.lines.length; stop += 1) {
      const history: History = historyAfter((store: Store): void => readAroundOthers(store, stopped, stop, others));

      expect({ stop, history }).toEqual({ stop, history: expected });
    }
  },
);

function backwards(read: ReadFiles): ReadFiles {
  return (store: Store, files: Transcript[]): void => read(store, files.toReversed());
}

/** Reads transcripts and then the small files of the agents into an empty history. */
function historyAfter(read: (store: Store) => void): History {
  const store: Store = emptyStore();
  read(store);
  savingService(store.repository).saveAgentFiles([...ORIGINAL.smallFiles, ...BRANCH.smallFiles]);

  return namedContentsOf(store);
}
