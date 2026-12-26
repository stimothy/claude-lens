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

const HISTORIES_OF_WHOLE_FILES = new Map<Transcript[], History>();

type ReadFiles = (store: Store, files: Transcript[]) => void;
type History = Record<string, string[]>;

interface Folder {
  folder: string;
  files: Transcript[];
}

interface Stop extends Folder {
  stopped: Transcript;
  /** After how many rows the reading stops. */
  stop: number;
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
  const history: History = historyAfter((store: Store): void => read(store, files));

  expect(history).toEqual(historyOfWhole(files));
});

// Each stop is a test of its own, because all of them together can reach the time limit of one test on a busy machine.
test.each(FOLDERS.flatMap(stopsIn))(
  "a stop after row $stop of $stopped.file.sessionId while the rest of $folder is read changes nothing",
  ({ files, stopped, stop }: Stop): void => {
    const others: Transcript[] = files.filter((file: Transcript): boolean => file !== stopped).toReversed();

    const history: History = historyAfter((store: Store): void => readAroundOthers(store, stopped, stop, others));

    expect(history).toEqual(historyOfWhole(files));
  },
);

/** The places between two rows of each main transcript of a folder. */
function stopsIn(folder: Folder): Stop[] {
  return folder.files
    .filter(({ file }: Transcript): boolean => file.agentId === null)
    .flatMap((stopped: Transcript): Stop[] =>
      stopped.lines.slice(1).map((_line: string, index: number): Stop => ({ ...folder, stopped, stop: index + 1 })),
    );
}

/** What a reading of whole files leaves. It is worked out once for the same files. */
function historyOfWhole(files: Transcript[]): History {
  const known: History | undefined = HISTORIES_OF_WHOLE_FILES.get(files);
  if (known !== undefined) {
    return known;
  }

  const history: History = historyAfter((store: Store): void => readWhole(store, files));
  HISTORIES_OF_WHOLE_FILES.set(files, history);

  return history;
}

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
