import { describe, expect, Mock, test, vi } from "vitest";

import { HistoryUnavailableError, TranscriptSection } from "../sessions";
import { FolderPresence, FollowingPace } from "../transcripts";
import { agentFileContent } from "../transcripts/agents/agent-file.test-helper";
import { everythingIsDone } from "../transcripts/following/made-up-clock.test-helper";
import { IngestionService } from "./ingestion-service";
import { MadeUpHistory, MadeUpIngestion, NOW } from "./made-up-ingestion.test-helper";
import { READER_VERSION } from "./reader-version";
import { IngestionFailure } from "./status/ingestion-failure";
import { FileSetAside, IngestionActivity, IngestionStatus } from "./status/ingestion-status";
import { CountedSmallFileProblem, SmallFileProblem } from "./status/small-file-problems";

const BAKERY = "bakery/session-1.jsonl";
const GARDEN = "garden/session-2.jsonl";
const HELPER_FILE = "bakery/session-1/subagents/agent-7.meta.json";
const LINE = '{"type":"mode"}\n';
const TITLE_OF_A_THIRD_SESSION = '{"type":"custom-title","sessionId":"session-3","customTitle":"Rolls"}\n';
const SWEEP_PAUSE = 30_000;
const FIRST_PAUSE = 5000;
const LONGEST_PAUSE = 300_000;
const LOCKED = new HistoryUnavailableError("database is locked", "5");
const SECRET_MISTAKE: IngestionFailure = { errorClass: "TypeError", code: null, message: null, time: NOW };
// One row more than a section should hold, and still less than the follower hands on in one step.
const TWO_PARTS: string = "{}\n".repeat(25_001);

test("what is added to the transcripts is saved together with how far they are read", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE + TITLE_OF_A_THIRD_SESSION);
  await ingestion.start();

  ingestion.files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(ingestion.history.sections).toMatchObject([
    {
      sessionId: "session-1",
      titles: [{ sessionId: "session-3", title: "Rolls" }],
      progress: { path: BAKERY, offset: LINE.length + TITLE_OF_A_THIRD_SESSION.length, readRows: 2 },
    },
    { sessionId: "session-1", titles: [], progress: { readRows: 3 } },
  ]);
});

test("whoever listens hears which sessions changed, once they are saved", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE + TITLE_OF_A_THIRD_SESSION);
  const heard: [string[], number][] = [];
  ingestion.onSessionsChanged.mockImplementation((sessionIds: string[]): void => {
    heard.push([sessionIds, ingestion.history.sections.length]);
  });

  await ingestion.start();

  expect(heard).toEqual([[["session-1", "session-3"], 1]]);
});

test("the status tells what cannot be followed for as long as it cannot", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.problems = [{ path: "bakery", reason: "unreadableFolder", code: "EACCES" }];
  await ingestion.start();
  const whileItLasts: IngestionStatus = ingestion.service.status();
  ingestion.onStatusChanged.mockClear();

  ingestion.files.problems = [];
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(whileItLasts.followingProblems).toEqual([
    {
      path: "bakery",
      reason: "unreadableFolder",
      code: "EACCES",
      sessionId: null,
      hidesTranscript: false,
      since: NOW,
    },
  ]);
  expect(ingestion.service.status().followingProblems).toEqual([]);
  expect(ingestion.onStatusChanged).toHaveBeenCalledOnce();
  expect(ingestion.service.incompleteSessions()).toEqual(new Set());
});

test("the status tells whether the folder of the transcripts is there, and whoever listens hears when that changes", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  const beforeItRuns: FolderPresence = ingestion.service.status().transcriptsFolder;
  ingestion.files.problems = [{ path: ".", reason: "unreadableFolder", code: "ENOENT" }];
  await ingestion.start();
  const whileItIsMissing: IngestionStatus = ingestion.service.status();
  ingestion.onStatusChanged.mockClear();

  ingestion.files.problems = [];
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(beforeItRuns).toBe("present");
  expect(whileItIsMissing).toMatchObject({
    activity: { name: "following" },
    transcriptsFolder: "missing",
    followingProblems: [],
  });
  expect(ingestion.service.status().transcriptsFolder).toBe("present");
  expect(ingestion.onStatusChanged).toHaveBeenCalledOnce();
});

test("a session with a transcript that cannot be opened is incomplete until it can", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(HELPER_FILE, agentFileContent());
  ingestion.files.refuseAccess(BAKERY, "EACCES");
  ingestion.files.refuseAccess(HELPER_FILE, "EACCES");
  await ingestion.start();
  const [incompleteBefore, heardBefore]: [ReadonlySet<string>, number] = [
    ingestion.service.incompleteSessions(),
    ingestion.onSessionsChanged.mock.calls.length,
  ];

  ingestion.files.allow(BAKERY);
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(incompleteBefore).toEqual(new Set(["session-1"]));
  expect(heardBefore).toBe(1);
  // The file about the agent still cannot be opened, but it holds no rows. The second call is for the rows that were saved.
  expect(ingestion.service.incompleteSessions()).toEqual(new Set());
  expect(ingestion.onSessionsChanged.mock.calls).toEqual([[["session-1"]], [["session-1"]], [["session-1"]]]);
});

test("a folder that cannot be listed marks its session, also when it takes the place of another one", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.problems = [{ path: "bakery/session-1/subagents", reason: "unreadableFolder", code: "EACCES" }];
  await ingestion.start();
  const incompleteBefore: ReadonlySet<string> = ingestion.service.incompleteSessions();

  ingestion.files.problems = [{ path: "garden/session-2/subagents", reason: "unreadableFolder", code: "EACCES" }];
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(incompleteBefore).toEqual(new Set(["session-1"]));
  expect(ingestion.service.incompleteSessions()).toEqual(new Set(["session-2"]));
});

test("a link marks its session, unless it stands for the small file of an agent", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.problems = [
    { path: BAKERY, reason: "symbolicLink", code: null },
    { path: "garden/session-2/subagents", reason: "symbolicLink", code: null },
    { path: "garden/session-3/subagents/agent-7.meta.json", reason: "symbolicLink", code: null },
  ];

  await ingestion.start();

  expect(ingestion.service.incompleteSessions()).toEqual(new Set(["session-1", "session-2"]));
});

test("a session whose transcript can be opened again after a pause is no longer incomplete", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(GARDEN, LINE);
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.refuseAccess(BAKERY, "EACCES");
  ingestion.history.refuse(GARDEN, LOCKED);
  await ingestion.start();
  const before: [string, ReadonlySet<string>] = [ingestion.activity.name, ingestion.service.incompleteSessions()];

  ingestion.files.allow(BAKERY);
  await ingestion.clock.pass(FIRST_PAUSE);

  expect(before).toEqual(["paused", new Set(["session-1"])]);
  expect(ingestion.service.incompleteSessions()).toEqual(new Set());
});

test("whoever listens hears of a session whose transcript is gone after a pause and no longer set aside", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(GARDEN, LINE);
  ingestion.files.write(BAKERY, LINE);
  ingestion.history.refuse(BAKERY, new TypeError("SECRET"));
  ingestion.history.refuse(GARDEN, LOCKED);
  await ingestion.start();
  const before: [string, ReadonlySet<string>] = [ingestion.activity.name, ingestion.service.incompleteSessions()];
  ingestion.onSessionsChanged.mockClear();

  ingestion.files.remove(BAKERY);
  await ingestion.clock.pass(FIRST_PAUSE);

  expect(before).toEqual(["paused", new Set(["session-1"])]);
  expect(ingestion.onSessionsChanged.mock.calls).toEqual([[["session-1"]]]);
});

test("another problem in the place of the one of a small file is a change of the status", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(HELPER_FILE, agentFileContent({ ovenLight: true }));
  await ingestion.start();
  ingestion.onStatusChanged.mockClear();

  ingestion.files.write(HELPER_FILE, agentFileContent({ ovenDoor: true }));
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(ingestion.onStatusChanged).toHaveBeenCalledOnce();
  expect(ingestion.service.status().smallFileProblems).toEqual([
    { kind: "unknownPart", name: "ovenDoor", fileCount: 1 },
  ]);
});

test("whoever listens hears each change of the status, and nothing while it stays the same", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  const { files, history, onStatusChanged, service }: MadeUpIngestion = ingestion;
  const heard: string[] = [];
  onStatusChanged.mockImplementation((): void => {
    const { activity, filesSetAside, smallFileProblems }: IngestionStatus = service.status();
    heard.push(`${activity.name}, ${filesSetAside.length} set aside, ${smallFileProblems.length} small`);
  });
  files.write(BAKERY, LINE);
  await ingestion.start();
  files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);
  heard.push("a sweep");

  history.refuse(BAKERY, new TypeError("SECRET"));
  files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);
  history.allow(BAKERY);
  files.write(BAKERY, TITLE_OF_A_THIRD_SESSION);
  await ingestion.clock.pass(SWEEP_PAUSE);
  files.write(HELPER_FILE, "no object");
  await ingestion.clock.pass(SWEEP_PAUSE);
  files.write(HELPER_FILE, "still no object");
  await ingestion.clock.pass(SWEEP_PAUSE);
  await ingestion.stop();

  expect(heard).toEqual([
    "reading, 0 set aside, 0 small",
    "following, 0 set aside, 0 small",
    "a sweep",
    "following, 1 set aside, 0 small",
    "following, 0 set aside, 0 small",
    "following, 0 set aside, 1 small",
    "stopped, 0 set aside, 1 small",
  ]);
});

test("the start-up code can set another pace", async (): Promise<void> => {
  const pace: FollowingPace = { pauseBetweenSweepsInMilliseconds: 7, gatheringTimeInMilliseconds: 1 };
  const ingestion = new MadeUpIngestion({ pace });
  await ingestion.start();

  await ingestion.clock.pass(7);

  expect(ingestion.files.timesListed).toBe(2);
});

test("after a restart the reading goes on where the history stands", async (): Promise<void> => {
  const first = new MadeUpIngestion();
  first.files.write(BAKERY, LINE);
  await first.start();
  await first.stop();
  first.files.append(BAKERY, LINE);

  const second = new MadeUpIngestion({ files: first.files, history: first.history });
  await second.start();

  expect(first.history.rowsSaved(BAKERY)).toEqual([1, 2]);
});

test("a transcript that an older version of the reader has read is read again from its start", async (): Promise<void> => {
  const first = new MadeUpIngestion();
  first.files.write(BAKERY, LINE);
  await first.start();
  await first.stop();
  for (const [fileId, progress] of first.history.progress) {
    first.history.progress.set(fileId, { ...progress, readerVersion: READER_VERSION - 1 });
  }

  const second = new MadeUpIngestion({ files: first.files, history: first.history });
  await second.start();

  expect(first.history.rowsSaved(BAKERY)).toEqual([1, 1]);
});

test("the ingestion counts as reading until it has caught up, and as following from then on", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(GARDEN, LINE);
  const activities: IngestionActivity[] = [ingestion.activity];
  ingestion.onSessionsChanged.mockImplementation((): void => {
    activities.push(ingestion.activity);
  });

  await ingestion.start();
  activities.push(ingestion.activity);
  ingestion.files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);
  await ingestion.stop();
  activities.push(ingestion.activity);

  expect(activities.map(({ name }: IngestionActivity): string => name)).toEqual([
    "stopped",
    "reading",
    "reading",
    "following",
    "following",
    "stopped",
  ]);
});

describe("a step that is too long for one section", async (): Promise<void> => {
  // Reading a full part takes seconds on a busy machine. It is done here, because only a test has a time limit.
  const whole: string[] = await eventsOfLongStep((): void => undefined);
  const stopped: string[] = await eventsOfLongStep((service: IngestionService): void => service.stop());

  test("is read and saved part by part, between which others have their turn", (): void => {
    expect(whole.slice(0, 5)).toEqual([
      "saved up to 0 after 25000 rows",
      "heard",
      "gave way",
      "saved up to 75003 after 25001 rows",
      "heard",
    ]);
  });

  test("ends between two parts when the ingestion is stopped while it gives way, and no other part is saved", (): void => {
    expect(stopped.filter((event: string): boolean => event !== "gave way")).toEqual([
      "saved up to 0 after 25000 rows",
      "heard",
      "ended",
    ]);
  });
});

test("a transcript whose section is refused is set aside, and the others are read on", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(GARDEN, LINE);
  ingestion.history.refuse(GARDEN, new TypeError("SECRET"));
  await ingestion.start();

  ingestion.files.append(GARDEN, LINE);
  ingestion.files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(ingestion.history.rowsSaved(BAKERY)).toEqual([1, 2]);
  expect(ingestion.onSessionsChanged.mock.calls).toEqual([[["session-2"]], [["session-1"]], [["session-1"]]]);
  expect(ingestion.service.incompleteSessions()).toEqual(new Set(["session-2"]));
  expect(ingestion.service.status()).toMatchObject({
    activity: { name: "following" },
    filesSetAside: [{ path: GARDEN, sessionId: "session-2", agentId: null, failure: SECRET_MISTAKE }],
  });
});

test("a transcript that is set aside is read again when it comes from its start", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(GARDEN, LINE);
  ingestion.history.refuse(GARDEN, new TypeError("SECRET"));
  await ingestion.start();
  ingestion.onSessionsChanged.mockClear();

  ingestion.history.allow(GARDEN);
  ingestion.files.write(GARDEN, TITLE_OF_A_THIRD_SESSION + LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(ingestion.history.rowsSaved(GARDEN)).toEqual([2]);
  expect(ingestion.service.status().filesSetAside).toEqual([]);
  expect(ingestion.service.incompleteSessions()).toEqual(new Set());
  // Once because the file is taken back, and once because of what was saved.
  expect(ingestion.onSessionsChanged.mock.calls).toEqual([[["session-2"]], [["session-2", "session-3"]]]);
});

test("a transcript that is set aside is tried again from its stored place after a pause", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(GARDEN, LINE);
  await ingestion.start();
  ingestion.files.append(BAKERY, LINE);
  ingestion.files.append(GARDEN, LINE);
  ingestion.history.refuse(GARDEN, new TypeError("SECRET"));
  ingestion.history.refuse(BAKERY, LOCKED);
  await ingestion.clock.pass(SWEEP_PAUSE);
  const setAsideInThePause: FileSetAside[] = ingestion.service.status().filesSetAside;
  ingestion.onSessionsChanged.mockClear();

  ingestion.history.allow(GARDEN);
  await ingestion.clock.pass(FIRST_PAUSE);

  expect(setAsideInThePause).toHaveLength(1);
  expect(ingestion.onSessionsChanged.mock.calls[0]).toEqual([["session-2"]]);
  expect(ingestion.history.rowsSaved(GARDEN)).toEqual([1, 2]);
  expect(ingestion.service.status().filesSetAside).toEqual([]);
});

test.each<[string, (ingestion: MadeUpIngestion) => void]>([
  ["a section", ({ history }: MadeUpIngestion): void => failOnce(history, "save")],
  ["the small file of an agent", ({ history }: MadeUpIngestion): void => failOnce(history, "saveAgentFiles")],
  ["the progress of a file", ({ history }: MadeUpIngestion): void => failOnce(history, "progressOf")],
])(
  "the ingestion pauses for 5 seconds when the history is unavailable for %s, and loses nothing",
  async (_case: string, spoil: (ingestion: MadeUpIngestion) => void): Promise<void> => {
    const ingestion = new MadeUpIngestion();
    ingestion.files.write(BAKERY, LINE);
    ingestion.files.write(HELPER_FILE, agentFileContent());
    spoil(ingestion);
    await ingestion.start();
    const paused: IngestionStatus = ingestion.service.status();

    await ingestion.clock.pass(FIRST_PAUSE - 1);
    const listsInThePause: number = ingestion.files.timesListed;
    await ingestion.clock.pass(1);

    expect(paused).toMatchObject({
      activity: {
        name: "paused",
        failure: { errorClass: "HistoryUnavailableError", code: "5", message: LOCKED.message, time: NOW },
      },
      filesSetAside: [],
      smallFileProblems: [],
    });
    expect(listsInThePause).toBe(1);
    expect(ingestion.history.rowsSaved(BAKERY)).toEqual([1]);
    expect(ingestion.history.agentFiles).not.toEqual([]);
    expect(ingestion.activity).toEqual({ name: "following" });
  },
);

test("the ingestion pauses after a mistake in the follower, whose message it does not tell", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.refuse(BAKERY, new TypeError("SECRET"));

  await ingestion.start();

  expect(ingestion.activity).toEqual({ name: "paused", failure: SECRET_MISTAKE });
});

test("the next follower starts only after the run of the last one has settled", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  const { clock, files }: MadeUpIngestion = ingestion;
  files.write(BAKERY, LINE);
  let failTheRead: (error: Error) => void = (): void => undefined;
  vi.spyOn(files, "read").mockReturnValueOnce(
    new Promise((_resolve: unknown, reject: (error: Error) => void): void => {
      failTheRead = reject;
    }),
  );
  await ingestion.start();

  // As long as the read is under way, the run cannot settle, however much time passes.
  await clock.pass(LONGEST_PAUSE);
  const whileItRuns: [string, number, number] = [ingestion.activity.name, files.timesListed, clock.waitingTimers];
  failTheRead(new TypeError("SECRET"));
  await everythingIsDone();
  const onceItSettled: [string, number, number] = [ingestion.activity.name, files.timesListed, clock.waitingTimers];
  await clock.pass(FIRST_PAUSE);

  expect(whileItRuns).toEqual(["reading", 1, 0]);
  expect(onceItSettled).toEqual(["paused", 1, 1]);
  expect(files.timesListed).toBe(2);
});

test("lines that another program has saved meanwhile pause the ingestion, which goes on behind them", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  const { files, history }: MadeUpIngestion = ingestion;
  files.write(BAKERY, LINE);
  await ingestion.start();
  files.append(BAKERY, LINE);
  const other = new MadeUpIngestion({ files, history });
  await other.start();
  await other.stop();

  await ingestion.clock.pass(SWEEP_PAUSE);
  const paused: IngestionStatus = ingestion.service.status();
  files.append(BAKERY, LINE);
  await ingestion.clock.pass(FIRST_PAUSE);

  expect(paused).toMatchObject({
    activity: { name: "paused", failure: { errorClass: "ProgressMismatchError" } },
    filesSetAside: [],
  });
  expect(history.rowsSaved(BAKERY)).toEqual([1, 2, 3]);
});

test("the pause doubles up to 5 minutes, also while other files are saved, until all is read", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.history.refuse(BAKERY, LOCKED);
  ingestion.files.write(GARDEN, LINE);
  await ingestion.start();

  const pauses: number[] = [];
  for (let count = 0; count < 8; count += 1) {
    ingestion.files.append(GARDEN, LINE);
    pauses.push(await secondsUntilTheNextList(ingestion));
  }
  ingestion.history.allow(BAKERY);
  await ingestion.clock.pass(LONGEST_PAUSE);
  ingestion.history.refuse(BAKERY, LOCKED);
  ingestion.files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);
  pauses.push(await secondsUntilTheNextList(ingestion));

  expect(pauses).toEqual([5, 10, 20, 40, 80, 160, 300, 300, 5]);
  expect(ingestion.history.rowsSaved(GARDEN)).toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
});

test("a transcript whose stored progress is not understood is read from its start", async (): Promise<void> => {
  const first = new MadeUpIngestion();
  first.files.write(BAKERY, LINE);
  await first.start();
  await first.stop();
  first.files.append(BAKERY, LINE);
  const notUnderstood = (): never => {
    throw new TypeError("SECRET");
  };
  vi.spyOn(first.history, "progressOf").mockImplementationOnce(notUnderstood).mockImplementationOnce(notUnderstood);

  const second = new MadeUpIngestion({ files: first.files, history: first.history });
  await second.start();

  expect(first.history.sections.at(-1)?.progress).toMatchObject({ offset: 2 * LINE.length, readRows: 2 });
  expect(second.service.status()).toMatchObject({ activity: { name: "following" }, filesSetAside: [] });
});

test("the small file of an agent is saved, and whoever listens hears which session changed", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(HELPER_FILE, agentFileContent({ agentType: "baker", toolUseId: "toolu_7", ovenLight: "on" }));

  await ingestion.start();

  expect(ingestion.history.agentFiles).toEqual([
    {
      sessionId: "session-1",
      agentId: "7",
      agentType: "baker",
      description: "Count sacks",
      toolUseId: "toolu_7",
      depth: 1,
    },
  ]);
  expect(ingestion.onSessionsChanged.mock.calls).toEqual([[["session-1"]]]);
  expect(ingestion.service.status().smallFileProblems).toEqual([
    { kind: "unknownPart", name: "ovenLight", fileCount: 1 },
  ]);
});

test.each<[string, string, SmallFileProblem[]]>([
  ["is not complete yet", '{"agentType": "SECRET', [{ kind: "unreadableFile", name: null }]],
  [
    "has malformed fields",
    agentFileContent({ agentType: ["SECRET"], spawnDepth: -1 }),
    [
      { kind: "unreadableFile", name: "agentType" },
      { kind: "unreadableFile", name: "spawnDepth" },
    ],
  ],
])(
  "a small file that %s holds nothing up and is counted until it can be read",
  async (_case: string, content: string, problems: SmallFileProblem[]): Promise<void> => {
    const ingestion = new MadeUpIngestion();
    ingestion.files.write(BAKERY, LINE);
    ingestion.files.write(HELPER_FILE, content);
    await ingestion.start();
    const before: IngestionStatus = ingestion.service.status();
    const heardBefore: unknown[] = [...ingestion.onSessionsChanged.mock.calls];

    ingestion.files.write(HELPER_FILE, agentFileContent());
    await ingestion.clock.pass(SWEEP_PAUSE);

    expect(before.activity).toEqual({ name: "following" });
    expect(before.smallFileProblems).toEqual(
      problems.map((problem: SmallFileProblem): object => ({ ...problem, fileCount: 1 })),
    );
    expect(heardBefore).toEqual([[["session-1"]]]);
    expect(ingestion.history.agentFiles).toHaveLength(1);
    expect(ingestion.service.status().smallFileProblems).toEqual([]);
  },
);

test("a small file that the history refuses holds nothing up and is counted by the class of the error", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(HELPER_FILE, agentFileContent());
  vi.spyOn(ingestion.history, "saveAgentFiles").mockImplementation((): never => {
    throw new RangeError("SECRET");
  });

  await ingestion.start();

  expect(ingestion.history.rowsSaved(BAKERY)).toEqual([1]);
  expect(ingestion.onSessionsChanged).toHaveBeenCalledOnce();
  expect(ingestion.service.status()).toMatchObject({
    activity: { name: "following" },
    smallFileProblems: [{ kind: "unsavedFile", name: "RangeError", fileCount: 1 }],
  });
});

test("the small files are counted anew after a pause", async (): Promise<void> => {
  const ingestion: MadeUpIngestion = ingestionOfLockedHistory();
  ingestion.files.write(HELPER_FILE, "no object");
  await ingestion.start();
  const inThePause: CountedSmallFileProblem[] = ingestion.service.status().smallFileProblems;

  ingestion.files.remove(HELPER_FILE);
  ingestion.history.allow(BAKERY);
  await ingestion.clock.pass(FIRST_PAUSE);

  expect(inThePause).toHaveLength(1);
  expect(ingestion.service.status().smallFileProblems).toEqual([]);
});

test("an error of whoever listens holds nothing up, and the last one is told with their count", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  const { files, history, onSessionsChanged, onStatusChanged }: MadeUpIngestion = ingestion;
  files.write(BAKERY, LINE);
  files.write(HELPER_FILE, agentFileContent());
  onSessionsChanged.mockImplementation((): never => {
    throw new TypeError("SECRET");
  });
  const failureBefore: unknown = ingestion.service.status().listenerFailure;
  await ingestion.start();

  onStatusChanged.mockClear();
  files.append(BAKERY, LINE);
  await ingestion.clock.pass(SWEEP_PAUSE);

  expect(failureBefore).toBeNull();
  // The failure is a change of the status too.
  expect(onStatusChanged).toHaveBeenCalledOnce();
  expect(history.rowsSaved(BAKERY)).toEqual([1, 2]);
  expect(history.agentFiles).toHaveLength(1);
  expect(ingestion.service.status()).toEqual({
    activity: { name: "following" },
    filesSetAside: [],
    transcriptsFolder: "present",
    followingProblems: [],
    smallFileProblems: [],
    listenerFailure: { failure: SECRET_MISTAKE, count: 3 },
  });
});

test("an error of whoever listens for the status is told, and does not call them again", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.onStatusChanged.mockImplementation((): never => {
    throw new TypeError("SECRET");
  });

  await ingestion.start();

  expect(ingestion.activity).toEqual({ name: "following" });
  // Once for the begin of the reading, and once for its end.
  expect(ingestion.onStatusChanged).toHaveBeenCalledTimes(2);
  expect(ingestion.service.status().listenerFailure).toEqual({ failure: SECRET_MISTAKE, count: 2 });
});

test("an ingestion that is stopped before it runs reads nothing", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.service.stop();

  await ingestion.runToItsEnd();

  expect(ingestion.files.timesListed).toBe(0);
  expect(ingestion.activity).toEqual({ name: "stopped" });
});

test("an ingestion that is stopped while it reads ends the step and reads no other file", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.files.write(GARDEN, LINE);
  ingestion.onSessionsChanged.mockImplementation((): void => ingestion.service.stop());

  await ingestion.runToItsEnd();

  expect(ingestion.history.sections).toMatchObject([{ progress: { path: GARDEN } }]);
});

test.each<[string, string, string]>([
  ["a transcript", BAKERY, LINE],
  ["the small file of an agent", HELPER_FILE, agentFileContent()],
])(
  "an ingestion that is stopped while %s is read saves nothing of it",
  async (_case: string, path: string, content: string): Promise<void> => {
    const ingestion = new MadeUpIngestion();
    ingestion.files.write(path, content);
    ingestion.files.beforeRead = (): void => ingestion.service.stop();

    await ingestion.runToItsEnd();

    expect(ingestion.files.reads).toEqual([path]);
    expect([...ingestion.history.sections, ...ingestion.history.agentFiles]).toEqual([]);
  },
);

test("an ingestion that is stopped while it follows leaves no timer and no watch behind", async (): Promise<void> => {
  const ingestion = new MadeUpIngestion();
  await ingestion.start();
  const timersBefore: number = ingestion.clock.waitingTimers;

  await ingestion.stop();

  expect(timersBefore).toBe(1);
  expect(ingestion.clock.waitingTimers).toBe(0);
  expect(ingestion.files.isWatched).toBe(false);
});

test("an ingestion that is stopped in a pause ends at once and leaves no timer behind", async (): Promise<void> => {
  const ingestion: MadeUpIngestion = ingestionOfLockedHistory();
  await ingestion.start();
  const before: [string, number] = [ingestion.activity.name, ingestion.clock.waitingTimers];

  await ingestion.stop();

  expect(before).toEqual(["paused", 1]);
  expect(ingestion.clock.waitingTimers).toBe(0);
  expect(ingestion.activity).toEqual({ name: "stopped" });
});

test("an ingestion that is stopped between a failure and its pause ends without it", async (): Promise<void> => {
  const ingestion: MadeUpIngestion = ingestionOfLockedHistory();
  // The time of the failure is asked for once the follower has ended, and the pause begins after that.
  ingestion.now.mockImplementation((): Date => {
    ingestion.service.stop();

    return NOW;
  });

  await ingestion.runToItsEnd();

  expect(ingestion.now).toHaveBeenCalledOnce();
  expect(ingestion.clock.waitingTimers).toBe(0);
  expect(ingestion.activity).toEqual({ name: "stopped" });
});

/** Reads one long step and tells what happened in which order. */
async function eventsOfLongStep(whileItGivesWay: (service: IngestionService) => void): Promise<string[]> {
  const events: string[] = [];
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, TWO_PARTS);
  const { clock, history, service }: MadeUpIngestion = ingestion;
  vi.spyOn(clock, "giveWay").mockImplementation((): Promise<void> => {
    events.push("gave way");
    whileItGivesWay(service);

    return Promise.resolve();
  });
  const parse: Mock = vi.spyOn(JSON, "parse");
  vi.spyOn(history, "save").mockImplementation(({ progress }: TranscriptSection): void => {
    events.push(`saved up to ${progress.offset} after ${parse.mock.calls.length} rows`);
  });
  ingestion.onSessionsChanged.mockImplementation((): void => {
    events.push("heard");
  });
  void service.run().then((): void => {
    events.push("ended");
  });
  await everythingIsDone();
  service.stop();
  await everythingIsDone();
  parse.mockRestore();

  return events;
}

/** Lets one function of the history fail the first time that it is called. */
function failOnce(history: MadeUpHistory, access: "progressOf" | "save" | "saveAgentFiles"): void {
  vi.spyOn(history, access).mockImplementationOnce((): never => {
    throw LOCKED;
  });
}

function ingestionOfLockedHistory(): MadeUpIngestion {
  const ingestion = new MadeUpIngestion();
  ingestion.files.write(BAKERY, LINE);
  ingestion.history.refuse(BAKERY, LOCKED);

  return ingestion;
}

/**
 * Lets time pass in seconds until the files are listed again, and tells how many it took.
 *
 * @throws if they are not listed within the longest pause.
 */
async function secondsUntilTheNextList({ clock, files }: MadeUpIngestion): Promise<number> {
  const listsBefore: number = files.timesListed;
  for (let seconds = 1; seconds * 1000 <= LONGEST_PAUSE; seconds += 1) {
    await clock.pass(1000);
    if (files.timesListed > listsBefore) {
      return seconds;
    }
  }

  throw new Error("The files were not listed again.");
}
