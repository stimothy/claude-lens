import { expect, Mock, onTestFinished, test, vi } from "vitest";

import { AddedLines, TranscriptLine } from "./added-lines";
import { FollowingProblem } from "./files/following-problem";
import { MadeUpTranscriptFiles } from "./files/made-up-transcript-files.test-helper";
import { UnfollowedPathError } from "./files/unfollowed-path-error";
import { UnreadablePathError } from "./files/unreadable-path-error";
import { LastingProblem } from "./lasting-problems";
import { CLOCK_START, everythingIsDone, MadeUpClock } from "./made-up-clock.test-helper";
import { ReadPosition } from "./read-position";
import {
  AgentFile,
  FolderPresence,
  FollowerConnections,
  FollowingPace,
  TranscriptFollower,
} from "./transcript-follower";

const BAKERY = "bakery/session-1.jsonl";
const GARDEN = "garden/session-2.jsonl";
const HELPER = "bakery/session-1/subagents/agent-7.jsonl";
const HELPER_FILE = "bakery/session-1/subagents/agent-7.meta.json";
const MISSING_FOLDER: FollowingProblem = { path: ".", reason: "unreadableFolder", code: "ENOENT" };
const GATHERING_TIME = 100;
const SWEEP_PAUSE = 30_000;
const LISTING_PAUSE = 1000;
const STEP_LENGTH = 262_144;
const LONGEST_LINE = 33_554_432;
const LONGEST_AGENT_FILE = 1_048_576;
// These two files are made here and not in a test, because a test has a time limit, and making so many bytes takes long
// on a busy machine.
const ENDED_LONG_LINE: Buffer = Buffer.concat([Buffer.alloc(LONGEST_LINE + 1, "x"), Buffer.from("\nwater\n")]);
const END_OF_THE_LONG_LINE = "the rest of it\nwater\n";
const LONG_LINE_THAT_ENDS_LATE: Buffer = Buffer.concat([
  Buffer.from("flour\n"),
  Buffer.alloc(LONGEST_LINE + STEP_LENGTH, "x"),
  Buffer.from(END_OF_THE_LONG_LINE),
]);

test("every complete line is handed on with its transcript and its place", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\nwäter\nunfinished");
  const history = new History();

  await follow(files, history);

  expect(history.added).toEqual([
    {
      file: { path: BAKERY, sessionId: "session-1", agentId: null },
      startOffset: 0,
      fromStart: true,
      lines: [
        { text: "flour", offset: 0 },
        { text: "wäter", offset: 6 },
      ],
      position: expect.objectContaining({ path: BAKERY, fileId: "file-1", offset: 13 }) as ReadPosition,
    },
  ]);
});

test("the transcript that changed last is read first", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(HELPER, "second\n");
  files.write(GARDEN, "third\n");
  files.write(BAKERY, "first\n");
  files.write(HELPER, "second\n");
  files.write(BAKERY, "first\n");
  const history = new History();

  await follow(files, history);

  expect(history.texts).toEqual(["first", "second", "third"]);
});

test("a hint leads to the added lines once the gathering time is over", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\nwa");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.append(BAKERY, "ter\n");
  files.hint(BAKERY);
  await clock.pass(GATHERING_TIME - 1);
  const beforeTheTime: string[] = [...history.texts];
  files.append(BAKERY, "salt\n");
  files.hint(BAKERY);
  await clock.pass(1);

  expect(beforeTheTime).toEqual(["flour"]);
  expect(history.added.slice(1)).toMatchObject([
    {
      fromStart: false,
      lines: [
        { text: "water", offset: 6 },
        { text: "salt", offset: 12 },
      ],
    },
  ]);
});

test.each([
  { about: "a new file", path: GARDEN },
  { about: "a folder", path: "garden" },
  { about: "something that is not named", path: null },
])(
  "a hint about $about leads to a new list after a second",
  async ({ path }: { path: string | null }): Promise<void> => {
    const files = new MadeUpTranscriptFiles();
    const history = new History();
    const clock: MadeUpClock = await follow(files, history);

    files.write(GARDEN, "seeds\n");
    files.hint(path);
    files.hint(path);
    await clock.pass(LISTING_PAUSE - 1);
    const beforeTheTime: string[] = [...history.texts];
    await clock.pass(1);

    expect(beforeTheTime).toEqual([]);
    expect(history.texts).toEqual(["seeds"]);
    expect(files.timesListed).toBe(2);
  },
);

test("a hint that comes while the files are listed asks for another list", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.duringList = (): void => {
    files.duringList = (): void => undefined;
    files.write(GARDEN, "seeds\n");
    files.hint(GARDEN);
  };
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  await clock.pass(LISTING_PAUSE);

  expect(history.texts).toEqual(["seeds"]);
});

test("a sweep finds what no event told of and reads no other file", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  files.write(GARDEN, "seeds\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  files.reads.length = 0;

  files.append(BAKERY, "water\n");
  await clock.pass(SWEEP_PAUSE - 1);
  const readsBeforeTheSweep: string[] = [...files.reads];
  await clock.pass(1);
  await clock.pass(SWEEP_PAUSE);

  expect(readsBeforeTheSweep).toEqual([]);
  expect(files.reads).toEqual([BAKERY]);
  expect(history.texts).toEqual(["seeds", "flour", "water"]);
});

test("a sweep comes 30 seconds after the last list, whatever asked for that", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const clock: MadeUpClock = await follow(files, new History());

  await clock.pass(SWEEP_PAUSE / 2);
  files.hint("bakery");
  await clock.pass(LISTING_PAUSE);
  await clock.pass(SWEEP_PAUSE - 1);
  const listsBeforeTheSweep: number = files.timesListed;
  await clock.pass(1);

  expect(listsBeforeTheSweep).toBe(2);
  expect(files.timesListed).toBe(3);
});

test("a sweep also answers the hints that have asked for a list", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const clock: MadeUpClock = await follow(files, new History());

  await clock.pass(SWEEP_PAUSE - 1);
  files.hint("bakery");
  await clock.pass(1);
  await clock.pass(LISTING_PAUSE);

  expect(files.timesListed).toBe(2);
});

test("a hint leads to one look and not to more with later hints", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  files.write(GARDEN, "seeds\n");
  const clock: MadeUpClock = await follow(files, new History());
  files.reads.length = 0;

  files.hint(BAKERY);
  await clock.pass(GATHERING_TIME);
  files.hint(GARDEN);
  await clock.pass(GATHERING_TIME);

  expect(files.reads).toEqual([BAKERY, GARDEN]);
});

test("an addition is noticed by its length when the time of the file is the same", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.isTimeStandingStill = true;
  files.append(BAKERY, "water\n");
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts).toEqual(["flour", "water"]);
});

test("a rewrite of the same length is noticed by its time", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.write(BAKERY, "sugar\n");
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts).toEqual(["flour", "sugar"]);
});

test("the start-up code can set another pace", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  const pace: FollowingPace = { pauseBetweenSweepsInMilliseconds: 50, gatheringTimeInMilliseconds: 5 };
  const clock: MadeUpClock = await follow(files, history, { pace });

  files.append(BAKERY, "water\n");
  files.hint(BAKERY);
  await clock.pass(5);
  const afterTheHint: string[] = [...history.texts];
  files.append(BAKERY, "salt\n");
  await clock.pass(50);

  expect(afterTheHint).toEqual(["flour", "water"]);
  expect(history.texts).toEqual(["flour", "water", "salt"]);
});

test("after a restart only what was added since is read", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  await follow(files, history);

  files.append(BAKERY, "water\n");
  await follow(files, history);

  expect(history.texts).toEqual(["flour", "water"]);
  expect(history.added[1]?.fromStart).toBe(false);
});

test("a file without a kept position is read from its start again", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  await follow(files, history);

  history.positions.clear();
  await follow(files, history);

  expect(history.texts).toEqual(["flour", "flour"]);
  expect(history.added[1]?.fromStart).toBe(true);
});

test("reading goes on where it was in a transcript that was moved", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.move(BAKERY, "bakery-worktree/session-1.jsonl");
  files.append("bakery-worktree/session-1.jsonl", "water\n");
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts).toEqual(["flour", "water"]);
  expect(history.added[1]).toMatchObject({
    file: { path: "bakery-worktree/session-1.jsonl" },
    fromStart: false,
    position: { path: "bakery-worktree/session-1.jsonl", fileId: "file-1" },
  });
});

test.each([
  {
    how: "another file took its place",
    change: (files: MadeUpTranscriptFiles): void => files.replace(BAKERY, "sugar\nbutter\n"),
    expected: ["sugar", "butter"],
  },
  {
    how: "it was shortened",
    change: (files: MadeUpTranscriptFiles): void => files.write(BAKERY, "flour\n"),
    expected: ["flour"],
  },
  {
    how: "its last line was removed and it has grown again",
    change: (files: MadeUpTranscriptFiles): void => files.write(BAKERY, "flour\nsugar\nbutter\n"),
    expected: ["flour", "sugar", "butter"],
  },
])("a transcript is read from its start when $how", async ({ change, expected }: Replacement): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\nwater\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  change(files);
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts.slice(2)).toEqual(expected);
  expect(history.added.map(({ fromStart }: AddedLines): boolean => fromStart)).toEqual([true, true]);
});

test("a new file with the identity of a removed one is read from its start", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  const fileId: string = files.remove(BAKERY);
  files.write(GARDEN, "seeds\nwater\n", fileId);
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts).toEqual(["flour", "seeds", "water"]);
  expect(history.added[1]?.fromStart).toBe(true);
});

test("a large transcript is read in steps that give way to the rest of the process", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const lines: string[] = Array.from({ length: 5 }, (_: unknown, index: number): string =>
    String(index).repeat(STEP_LENGTH / 2),
  );
  files.write(BAKERY, `${lines.join("\n")}\n`);
  const history = new History();

  const clock: MadeUpClock = await follow(files, history);

  expect(history.texts).toEqual(lines);
  expect(history.added.length).toBeGreaterThan(2);
  expect(clock.timesGivenWay).toBeGreaterThanOrEqual(history.added.length);
});

test("a file that an event names goes ahead of the files that wait", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(GARDEN, "last\n");
  files.write(HELPER, "between\n");
  files.write(BAKERY, "first\n");
  const history = new History();
  const firstSave: PromiseWithResolvers<null> = Promise.withResolvers<null>();
  const onLines = async (added: AddedLines): Promise<void> => {
    await history.keep(added);
    await firstSave.promise;
  };
  const clock: MadeUpClock = await follow(files, history, { onLines });

  files.hint(GARDEN);
  await clock.pass(GATHERING_TIME);
  const whileTheFirstIsSaved: string[] = [...files.reads];
  firstSave.resolve(null);
  await everythingIsDone();

  expect(whileTheFirstIsSaved).toEqual([BAKERY]);
  expect(history.texts).toEqual(["first", "last", "between"]);
});

test("a partly read file takes turns with a file that an event names", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(GARDEN, fileOfSteps(3));
  files.write(BAKERY, fileOfSteps(3));
  const history = new History();
  const firstSave: PromiseWithResolvers<null> = Promise.withResolvers<null>();
  const onLines = async (added: AddedLines): Promise<void> => {
    await history.keep(added);
    await firstSave.promise;
  };
  const clock: MadeUpClock = await follow(files, history, { onLines });

  files.hint(GARDEN);
  await clock.pass(GATHERING_TIME);
  firstSave.resolve(null);
  await everythingIsDone();

  expect(files.reads.slice(0, 4)).toEqual([BAKERY, GARDEN, BAKERY, GARDEN]);
});

test("a new list comes before the next step and keeps the rest of a partly read file", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, `${fileOfSteps(3)}the last line\n`);
  const history = new History();
  const firstSave: PromiseWithResolvers<null> = Promise.withResolvers<null>();
  const onLines = async (added: AddedLines): Promise<void> => {
    await history.keep(added);
    await firstSave.promise;
  };
  const clock: MadeUpClock = await follow(files, history, { onLines });

  const readsBeforeTheList: number[] = [];
  files.duringList = (): void => {
    readsBeforeTheList.push(files.reads.length);
  };
  files.hint(null);
  await clock.pass(LISTING_PAUSE);
  firstSave.resolve(null);
  await everythingIsDone();

  expect(readsBeforeTheList).toEqual([1]);
  expect(history.texts.at(-1)).toBe("the last line");
});

test("the pause before a sweep begins only when all that the last one found is read", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const save: PromiseWithResolvers<null> = Promise.withResolvers<null>();
  const onLines = async (): Promise<void> => {
    await save.promise;
  };
  const clock: MadeUpClock = await follow(files, new History(), { onLines });

  await clock.pass(SWEEP_PAUSE);
  save.resolve(null);
  await everythingIsDone();
  await clock.pass(SWEEP_PAUSE - 1);
  const listsBeforeTheSweep: number = files.timesListed;
  await clock.pass(1);

  expect(listsBeforeTheSweep).toBe(1);
  expect(files.timesListed).toBe(2);
});

test("a step is repeated with twice the length until the line fits", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, `${"x".repeat(STEP_LENGTH * 3)}\n`);

  await follow(files, new History());

  expect(files.readLengths).toEqual([STEP_LENGTH, STEP_LENGTH * 2, STEP_LENGTH * 4]);
});

test("a line that is longer than a step is handed on whole", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const longLine: string = "x".repeat(STEP_LENGTH * 5);
  const otherLines: string[] = Array.from({ length: 6 }, (): string => "y".repeat(STEP_LENGTH - 1));
  files.write(BAKERY, `flour\n${longLine}\n${otherLines.join("\n")}\n`);
  const history = new History();

  await follow(files, history);

  expect(history.texts).toEqual(["flour", longLine, ...otherLines]);
  // The steps are short again after the long line.
  expect(history.added.at(-1)?.lines).toHaveLength(1);
  expect(history.problems).toEqual([]);
});

test("a line just beyond the greatest length is passed over even though it has ended", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, ENDED_LONG_LINE);
  const history = new History();

  await follow(files, history);

  expect(history.texts).toEqual(["water"]);
  expect(history.problems).toEqual([]);
});

test("a file that gives fewer bytes than its length says is left until the next look", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  files.mostBytesPerRead = 3;
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  const readsAtFirst: number = files.reads.length;

  files.mostBytesPerRead = Infinity;
  files.hint(BAKERY);
  await clock.pass(GATHERING_TIME);

  expect(readsAtFirst).toBeLessThan(10);
  expect(history.texts).toEqual(["flour"]);
});

test("a line that is too long is passed over, also when it ends after a restart", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, LONG_LINE_THAT_ENDS_LATE.subarray(0, -END_OF_THE_LONG_LINE.length));
  const history = new History();
  await follow(files, history);

  files.write(BAKERY, LONG_LINE_THAT_ENDS_LATE);
  await follow(files, history);

  expect(history.texts).toEqual(["flour", "water"]);
  expect(history.problems).toEqual([]);
});

test("a transcript that cannot be read is a problem until it can be, is tried again and does not hold up the others", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(GARDEN, "seeds\n");
  files.write(BAKERY, "flour\n");
  files.refuse(BAKERY, new UnreadablePathError("EACCES"));
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  await clock.pass(SWEEP_PAUSE);
  const whileRefused: string[] = [...history.texts];

  files.allow(BAKERY);
  await clock.pass(SWEEP_PAUSE);

  expect(whileRefused).toEqual(["seeds"]);
  expect(history.texts).toEqual(["seeds", "flour"]);
  expect(history.problems).toEqual([[{ path: BAKERY, reason: "unreadableFile", code: "EACCES" }], []]);
});

test("a transcript that stops being readable halfway is read on by a later sweep", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const halfLine: string = "x".repeat(STEP_LENGTH / 2);
  files.write(BAKERY, `${halfLine}\n${halfLine}\nflour\n`);
  files.beforeRead = (): void => {
    if (files.reads.length === 2) {
      files.refuse(BAKERY, new UnreadablePathError("EIO"));
    }
  };
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  const textsAtFirst: string[] = [...history.texts];

  files.allow(BAKERY);
  await clock.pass(SWEEP_PAUSE);

  expect(textsAtFirst).toEqual([halfLine]);
  expect(history.texts).toEqual([halfLine, halfLine, "flour"]);
});

test.each([
  { how: "for another reason", allowedBetween: false, secondCode: "EIO", codes: [["EACCES"], ["EIO"]] },
  {
    how: "again after it could be read",
    allowedBetween: true,
    secondCode: "EACCES",
    codes: [["EACCES"], [], ["EACCES"]],
  },
])(
  "a transcript that cannot be read $how is another problem",
  async ({ allowedBetween, secondCode, codes }: SecondRefusal): Promise<void> => {
    const files = new MadeUpTranscriptFiles();
    files.write(BAKERY, "flour\n");
    files.refuse(BAKERY, new UnreadablePathError("EACCES"));
    const history = new History();
    const clock: MadeUpClock = await follow(files, history);
    if (allowedBetween) {
      files.allow(BAKERY);
      await clock.pass(SWEEP_PAUSE);
      files.append(BAKERY, "water\n");
    }

    files.refuse(BAKERY, new UnreadablePathError(secondCode));
    await clock.pass(SWEEP_PAUSE);

    expect(
      history.problems.map((problems: FollowingProblem[]): unknown[] =>
        problems.map(({ code }: FollowingProblem): string | null => code),
      ),
    ).toEqual(codes);
  },
);

test.each([
  {
    how: "is gone",
    change: (files: MadeUpTranscriptFiles): void => {
      files.remove(BAKERY);
    },
    expected: [],
  },
  {
    how: "was replaced",
    change: (files: MadeUpTranscriptFiles): void => files.replace(BAKERY, "sugar\n"),
    expected: ["sugar"],
  },
])(
  "a transcript that $how when its turn comes is no problem",
  async ({ change, expected }: ChangeBeforeRead): Promise<void> => {
    const files = new MadeUpTranscriptFiles();
    files.write(BAKERY, "flour\n");
    files.beforeRead = (): void => {
      files.beforeRead = (): void => undefined;
      change(files);
    };
    const history = new History();
    const clock: MadeUpClock = await follow(files, history);
    const beforeTheNextList: string[] = [...history.texts];

    await clock.pass(LISTING_PAUSE);

    expect(beforeTheNextList).toEqual([]);
    expect(history.texts).toEqual(expected);
    expect(history.problems).toEqual([]);
  },
);

test("a transcript that a sweep finds gone before its gathering time is over is not read", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const clock: MadeUpClock = await follow(files, new History());
  files.reads.length = 0;
  await clock.pass(SWEEP_PAUSE - 1);

  files.hint(BAKERY);
  files.remove(BAKERY);
  await clock.pass(1);
  await clock.pass(GATHERING_TIME);
  files.write(GARDEN, "seeds\n");
  await clock.pass(SWEEP_PAUSE);

  expect(files.reads).toEqual([GARDEN]);
});

test("a partly read transcript that is away for a moment is read on by the next sweep", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, `${fileOfSteps(2)}the last line\n`);
  files.beforeRead = (): void => {
    if (files.reads.length === 2) {
      files.move(BAKERY, GARDEN);
    }
  };
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.move(GARDEN, BAKERY);
  await clock.pass(LISTING_PAUSE);

  expect(history.texts.at(-1)).toBe("the last line");
  expect(history.problems).toEqual([]);
});

test.each([
  { what: "a link", path: BAKERY, reason: "symbolicLink" },
  { what: "a folder that became a link", path: "bakery", reason: "symbolicLink" },
  { what: "a named pipe", path: BAKERY, reason: "notAFile" },
] as const)(
  "$what in the way of a listed file is a problem until it is gone and does not hold up the others",
  async ({ path, reason }: ObstacleCase): Promise<void> => {
    const files = new MadeUpTranscriptFiles();
    files.write(GARDEN, "seeds\n");
    files.write(BAKERY, "flour\n");
    files.refuse(BAKERY, new UnfollowedPathError(path, reason));
    const history = new History();
    const clock: MadeUpClock = await follow(files, history);
    const problem: FollowingProblem = { path, reason, code: null };
    const textsAtFirst: string[] = [...history.texts];
    const problemsAtFirst: FollowingProblem[][] = [...history.problems];

    files.problems = [problem];
    await clock.pass(LISTING_PAUSE);
    const listsAfterASecond: number = files.timesListed;
    files.allow(BAKERY);
    files.problems = [];
    await clock.pass(SWEEP_PAUSE);

    expect(textsAtFirst).toEqual(["seeds"]);
    expect(problemsAtFirst).toEqual([[problem]]);
    expect(listsAfterASecond).toBe(2);
    expect(history.problems).toEqual([[problem], []]);
    expect(history.texts).toEqual(["seeds", "flour"]);
  },
);

test("a problem that one list names twice is one problem", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const problem: FollowingProblem = { path: "bakery", reason: "symbolicLink", code: null };
  files.problems = [problem, { ...problem }];
  const history = new History();

  await follow(files, history);

  expect(history.problems).toEqual([[problem]]);
});

test("a problem of the list holds as long as the lists find it, and again when it comes back", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const problem: FollowingProblem = { path: "bakery", reason: "unreadableFolder", code: "EACCES" };
  files.problems = [problem];
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  await clock.pass(SWEEP_PAUSE);
  const whileItLasts: FollowingProblem[][] = [...history.problems];

  files.problems = [];
  await clock.pass(SWEEP_PAUSE);
  files.problems = [problem];
  await clock.pass(SWEEP_PAUSE);

  expect(whileItLasts).toEqual([[problem]]);
  expect(history.problems).toEqual([[problem], [], [problem]]);
});

test.each<FollowingProblem>([
  { path: "garden", reason: "unreadableFolder", code: "EACCES" },
  { path: "bakery", reason: "symbolicLink", code: "EACCES" },
  { path: "bakery", reason: "unreadableFolder", code: "EIO" },
])("a problem of $path, $reason, $code is told from a lasting one", async (other: FollowingProblem): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const lasting: FollowingProblem = { path: "bakery", reason: "unreadableFolder", code: "EACCES" };
  files.problems = [lasting];
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.problems = [lasting, other];
  await clock.pass(SWEEP_PAUSE);

  expect(history.problems).toEqual([[lasting], [lasting, other]]);
});

test("a watch that is refused is a problem until it runs, and tried again by every sweep", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  files.watchRefusal = "ENOENT";
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  await clock.pass(SWEEP_PAUSE);
  const isWatchedWhileRefused: boolean = files.isWatched;

  files.watchRefusal = null;
  await clock.pass(SWEEP_PAUSE);

  expect(isWatchedWhileRefused).toBe(false);
  expect(files.isWatched).toBe(true);
  expect(history.texts).toEqual(["flour"]);
  expect(history.problems).toEqual([[{ path: ".", reason: "notWatched", code: "ENOENT" }], []]);
});

test("on a platform that is not watched the sweeps find everything, and that is told once", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.canBeWatched = false;
  files.write(BAKERY, "flour\n");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.append(BAKERY, "water\n");
  await clock.pass(SWEEP_PAUSE);

  expect(history.texts).toEqual(["flour", "water"]);
  expect(history.problems).toEqual([[{ path: ".", reason: "notWatched", code: null }]]);
});

test("a watch that fails later is closed, and a problem until the next sweep starts it again", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.failWatch("EMFILE");
  await everythingIsDone();
  const isWatchedAfterTheFailure: boolean = files.isWatched;
  await clock.pass(SWEEP_PAUSE);

  expect(isWatchedAfterTheFailure).toBe(false);
  expect(files.isWatched).toBe(true);
  expect(history.problems).toEqual([[{ path: ".", reason: "notWatched", code: "EMFILE" }], []]);
});

test("a missing folder of all projects is told as a state and is no problem", async (): Promise<void> => {
  const files: MadeUpTranscriptFiles = filesWithoutTheirFolder();
  const history = new History();

  const clock: MadeUpClock = await follow(files, history);
  await clock.pass(SWEEP_PAUSE);

  expect(history.folders).toEqual(["missing"]);
  expect(history.problems).toEqual([]);
});

test.each<FollowingProblem>([
  { path: ".", reason: "unreadableFolder", code: "EACCES" },
  { path: ".", reason: "unreadableFolder", code: "ENOTDIR" },
  { path: "bakery", reason: "unreadableFolder", code: "ENOENT" },
  { path: "bakery", reason: "unreadableFile", code: "ENOENT" },
])(
  "$reason of $path with $code is a problem, and no missing folder",
  async (problem: FollowingProblem): Promise<void> => {
    const files = new MadeUpTranscriptFiles();
    files.problems = [problem];
    files.watchRefusal = "ENOENT";
    const history = new History();

    await follow(files, history);

    expect(history.folders).toEqual([]);
    expect(history.problems).toEqual([[problem, { path: ".", reason: "notWatched", code: "ENOENT" }]]);
  },
);

test.each([
  { why: "the platform is not watched", canBeWatched: false, code: null },
  { why: "the system refuses it for another reason", canBeWatched: true, code: "EMFILE" },
])(
  "that $why is a problem also while the folder of all projects is missing",
  async ({ canBeWatched, code }: UnwatchedCase): Promise<void> => {
    const files: MadeUpTranscriptFiles = filesWithoutTheirFolder();
    files.canBeWatched = canBeWatched;
    files.watchRefusal = code;
    const history = new History();

    await follow(files, history);

    expect(history.folders).toEqual(["missing"]);
    expect(history.problems).toEqual([[{ path: ".", reason: "notWatched", code }]]);
  },
);

test("a missing folder of all projects is found by the next sweep, with all that is in it", async (): Promise<void> => {
  const files: MadeUpTranscriptFiles = filesWithoutTheirFolder();
  const problem: FollowingProblem = { path: "garden", reason: "symbolicLink", code: null };
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.watchRefusal = null;
  files.problems = [problem];
  files.write(BAKERY, "flour\n");
  await clock.pass(SWEEP_PAUSE);

  expect(history.folders).toEqual(["missing", "present"]);
  expect(history.problems).toEqual([[problem]]);
  expect(history.texts).toEqual(["flour"]);
  expect(files.isWatched).toBe(true);
});

test("a folder of all projects that is taken away is missing from the next sweep on", async (): Promise<void> => {
  const files: MadeUpTranscriptFiles = filesWithTranscript();
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.remove(BAKERY);
  files.problems = [MISSING_FOLDER];
  await clock.pass(SWEEP_PAUSE);

  expect(history.folders).toEqual(["missing"]);
  expect(history.problems).toEqual([]);
});

test("a problem of a file leaves with the file", async (): Promise<void> => {
  const files: MadeUpTranscriptFiles = filesWithUnreadableTranscript();
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.remove(BAKERY);
  await clock.pass(SWEEP_PAUSE);

  expect(history.problems).toEqual([[{ path: BAKERY, reason: "unreadableFile", code: "EACCES" }], []]);
});

test("each problem tells since when it holds and which session it belongs to", async (): Promise<void> => {
  const files: MadeUpTranscriptFiles = filesWithUnreadableTranscript();
  const clock = new MadeUpClock();
  const follower: TranscriptFollower = followerOf(files, clock, new History());
  onTestFinished((): void => follower.stop());
  void follower.run();
  await everythingIsDone();

  files.problems = [{ path: "garden", reason: "symbolicLink", code: null }];
  await clock.pass(SWEEP_PAUSE);
  await clock.pass(SWEEP_PAUSE);

  expect(follower.problems()).toEqual([
    {
      path: "garden",
      reason: "symbolicLink",
      code: null,
      sessionId: null,
      hidesTranscript: false,
      since: new Date(CLOCK_START.getTime() + SWEEP_PAUSE),
    },
    {
      path: BAKERY,
      reason: "unreadableFile",
      code: "EACCES",
      sessionId: "session-1",
      hidesTranscript: true,
      since: CLOCK_START,
    },
  ]);
});

test.each([
  { what: "lines", path: BAKERY, callback: "onLines" },
  { what: "a file about an agent", path: HELPER_FILE, callback: "onAgentFile" },
])("$what that cannot be saved end the run with the error", async ({ path, callback }: FailedSave): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(path, "flour\n");
  const failure = new Error("The disk is full.");
  const follower: TranscriptFollower = followerOf(files, new MadeUpClock(), new History(), {
    [callback]: (): Promise<void> => Promise.reject(failure),
  });

  await expect(follower.run()).rejects.toBe(failure);
  expect(files.isWatched).toBe(false);
});

test.each([
  {
    where: "a read",
    breakIt: (files: MadeUpTranscriptFiles, mistake: Error): void => files.refuse(BAKERY, mistake),
  },
  {
    where: "the start of the watch",
    breakIt: (files: MadeUpTranscriptFiles, mistake: Error): void => {
      vi.spyOn(files, "watch").mockImplementation((): never => {
        throw mistake;
      });
    },
  },
])("an error in $where that is no refusal of the system ends the run", async ({ breakIt }: Mistake): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const mistake = new TypeError("A mistake in the code.");
  breakIt(files, mistake);
  const history = new History();
  const follower: TranscriptFollower = followerOf(files, new MadeUpClock(), history);

  await expect(follower.run()).rejects.toBe(mistake);
  expect(history.problems).toEqual([]);
});

test.each([
  { callback: "onProblemsChanged", files: filesWithProblem(), why: "a folder that cannot be listed" },
  { callback: "onProblemsChanged", files: filesWithUnreadableTranscript(), why: "a transcript that cannot be read" },
  { callback: "onProblemsChanged", files: filesThatCannotBeWatched(), why: "files that are not watched" },
  { callback: "onTranscriptsFolderChanged", files: filesWithoutTheirFolder(), why: "a folder that is missing" },
  { callback: "positionOf", files: filesWithTranscript(), why: "a transcript" },
  { callback: "onCaughtUp", files: filesWithTranscript(), why: "having read everything" },
])(
  "an error that $callback throws about $why ends the run",
  async ({ callback, files }: FaultyCallback): Promise<void> => {
    // The follower knows this kind of error as a refusal of the system, which it is not when a callback throws it.
    const failure = new UnreadablePathError("EACCES");
    const throwOnce: Mock = vi.fn().mockImplementationOnce((): never => {
      throw failure;
    });
    const follower: TranscriptFollower = followerOf(files, new MadeUpClock(), new History(), { [callback]: throwOnce });
    onTestFinished((): void => follower.stop());
    const onEnd: Mock = vi.fn();

    void follower.run().catch(onEnd);
    await everythingIsDone();

    expect(onEnd).toHaveBeenCalledExactlyOnceWith(failure);
    expect(throwOnce).toHaveBeenCalledOnce();
  },
);

test("a follower that is stopped while it waits leaves no timer and no watch behind", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  const clock = new MadeUpClock();
  const follower: TranscriptFollower = followerOf(files, clock, new History());
  const run: Promise<void> = follower.run();
  await everythingIsDone();
  files.hint(BAKERY);
  files.hint("garden");
  const timersBefore: number = clock.waitingTimers;

  follower.stop();
  await run;

  expect(timersBefore).toBe(3);
  expect(clock.waitingTimers).toBe(0);
  expect(files.isWatched).toBe(false);
});

test("a follower that is stopped during a step ends it and hands on nothing more", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(GARDEN, "seeds\n");
  files.write(BAKERY, "flour\n");
  const history = new History();
  const save: PromiseWithResolvers<null> = Promise.withResolvers<null>();
  const onLines = async (added: AddedLines): Promise<void> => {
    await save.promise;
    await history.keep(added);
  };
  const follower: TranscriptFollower = followerOf(files, new MadeUpClock(), history, { onLines });
  const run: Promise<void> = follower.run();
  await everythingIsDone();

  follower.stop();
  save.resolve(null);
  await run;

  expect(history.texts).toEqual(["flour"]);
});

test("a follower that is stopped by the one that hears of a problem ends at once", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  const clock = new MadeUpClock();
  const onEnd: Mock = vi.fn();
  const follower: TranscriptFollower = followerOf(files, clock, new History(), {
    onProblemsChanged: (): void => follower.stop(),
  });
  void follower.run().then(onEnd);
  await everythingIsDone();

  files.failWatch("EMFILE");
  await everythingIsDone();

  expect(onEnd).toHaveBeenCalledOnce();
  expect(clock.waitingTimers).toBe(0);
});

test("the caller hears each time that all that was found is read", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");
  files.write(GARDEN, "seeds\n");
  const heard: string[] = [];
  const history = new History();
  const onCaughtUp = (): void => {
    heard.push(history.texts.join(" "));
  };
  const clock: MadeUpClock = await follow(files, history, { onCaughtUp });

  files.append(BAKERY, "water\n");
  await clock.pass(SWEEP_PAUSE);

  expect(heard).toEqual(["seeds flour", "seeds flour water"]);
});

test("the file about an agent is handed on whole, also before its transcript is there", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(HELPER_FILE, '{"agentType":\n"baker"}');
  const history = new History();

  await follow(files, history);

  expect(history.agentFiles).toEqual([
    { file: { path: HELPER, sessionId: "session-1", agentId: "7" }, content: '{"agentType":\n"baker"}' },
  ]);
  expect(history.added).toEqual([]);
});

test("the file about an agent is handed on again only when it has changed", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(HELPER_FILE, "working");
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);
  files.hint(HELPER_FILE);
  await clock.pass(GATHERING_TIME);
  await clock.pass(SWEEP_PAUSE);

  files.write(HELPER_FILE, "resting");
  files.hint(HELPER_FILE);
  await clock.pass(GATHERING_TIME);
  files.replace(HELPER_FILE, "finished");
  await clock.pass(SWEEP_PAUSE);

  expect(history.agentFiles.map(({ content }: AgentFile): string => content)).toEqual([
    "working",
    "resting",
    "finished",
  ]);
});

test("a file about an agent is handed on up to a limit, and a longer one is a problem until it is short", async (): Promise<void> => {
  const files = new MadeUpTranscriptFiles();
  files.write(HELPER_FILE, "x".repeat(LONGEST_AGENT_FILE));
  const history = new History();
  const clock: MadeUpClock = await follow(files, history);

  files.append(HELPER_FILE, "x");
  await clock.pass(SWEEP_PAUSE);
  await clock.pass(SWEEP_PAUSE);
  const readsWhileUnchanged: number = files.reads.length;
  files.append(HELPER_FILE, "x");
  await clock.pass(SWEEP_PAUSE);
  files.write(HELPER_FILE, "short");
  await clock.pass(SWEEP_PAUSE);
  files.write(HELPER_FILE, "x".repeat(LONGEST_AGENT_FILE + 1));
  await clock.pass(SWEEP_PAUSE);

  expect(readsWhileUnchanged).toBe(2);
  const tooLong: FollowingProblem = { path: HELPER_FILE, reason: "agentFileTooLong", code: null };
  expect(history.agentFiles.map(({ content }: AgentFile): number => content.length)).toEqual([LONGEST_AGENT_FILE, 5]);
  expect(history.problems).toEqual([[tooLong], [], [tooLong]]);
});

interface ChangeBeforeRead {
  change: (files: MadeUpTranscriptFiles) => void;
  expected: string[];
}

interface FailedSave {
  path: string;
  callback: string;
}

interface FaultyCallback {
  callback: string;
  files: MadeUpTranscriptFiles;
}

interface Mistake {
  breakIt: (files: MadeUpTranscriptFiles, mistake: Error) => void;
}

interface ObstacleCase {
  path: string;
  reason: "symbolicLink" | "notAFile";
}

interface Replacement {
  change: (files: MadeUpTranscriptFiles) => void;
  expected: string[];
}

interface UnwatchedCase {
  canBeWatched: boolean;
  code: string | null;
}

interface SecondRefusal {
  allowedBetween: boolean;
  secondCode: string;
  codes: string[][];
}

/** Keeps what it is handed, as the history will. */
class History {
  readonly added: AddedLines[] = [];
  readonly agentFiles: AgentFile[] = [];
  /** The problems that held each time that they had changed. */
  readonly problems: FollowingProblem[][] = [];
  /** Whether the folder of all projects was there, each time that this had changed. */
  readonly folders: FolderPresence[] = [];
  readonly positions = new Map<string, ReadPosition>();

  get texts(): string[] {
    return this.added.flatMap(({ lines }: AddedLines): string[] =>
      lines.map(({ text }: TranscriptLine): string => text),
    );
  }

  keep(added: AddedLines): Promise<void> {
    this.added.push(added);
    this.positions.set(added.position.fileId, added.position);

    return Promise.resolve();
  }
}

/** A text of lines that are each half a step long, together the given number of steps. */
function fileOfSteps(steps: number): string {
  return `${"x".repeat(STEP_LENGTH / 2 - 1)}\n`.repeat(steps * 2);
}

function filesWithProblem(): MadeUpTranscriptFiles {
  const files = new MadeUpTranscriptFiles();
  files.problems = [{ path: "bakery", reason: "unreadableFolder", code: "EACCES" }];

  return files;
}

function filesWithUnreadableTranscript(): MadeUpTranscriptFiles {
  const files: MadeUpTranscriptFiles = filesWithTranscript();
  files.refuse(BAKERY, new UnreadablePathError("EACCES"));

  return files;
}

function filesThatCannotBeWatched(): MadeUpTranscriptFiles {
  const files = new MadeUpTranscriptFiles();
  files.canBeWatched = false;

  return files;
}

/** A folder of all projects that is not there, as macOS tells of it: it can neither be listed nor watched. */
function filesWithoutTheirFolder(): MadeUpTranscriptFiles {
  const files = new MadeUpTranscriptFiles();
  files.problems = [MISSING_FOLDER];
  files.watchRefusal = "ENOENT";

  return files;
}

function filesWithTranscript(): MadeUpTranscriptFiles {
  const files = new MadeUpTranscriptFiles();
  files.write(BAKERY, "flour\n");

  return files;
}

/** Runs a follower until the test ends, and waits until it has read all that is there. */
async function follow(
  files: MadeUpTranscriptFiles,
  history: History,
  changes: Partial<FollowerConnections> = {},
): Promise<MadeUpClock> {
  const clock = new MadeUpClock();
  const follower: TranscriptFollower = followerOf(files, clock, history, changes);
  const run: Promise<void> = follower.run();
  onTestFinished(async (): Promise<void> => {
    follower.stop();
    await run;
  });
  await everythingIsDone();

  return clock;
}

function followerOf(
  files: MadeUpTranscriptFiles,
  clock: MadeUpClock,
  history: History,
  changes: Partial<FollowerConnections> = {},
): TranscriptFollower {
  const follower = new TranscriptFollower({
    files,
    clock,
    positionOf: (fileId: string): ReadPosition | null => history.positions.get(fileId) ?? null,
    onLines: (added: AddedLines): Promise<void> => history.keep(added),
    onAgentFile: (agentFile: AgentFile): Promise<void> => {
      history.agentFiles.push(agentFile);

      return Promise.resolve();
    },
    onProblemsChanged: (): void => {
      history.problems.push(
        follower.problems().map(({ path, reason, code }: LastingProblem): FollowingProblem => ({ path, reason, code })),
      );
    },
    onTranscriptsFolderChanged: (): void => {
      history.folders.push(follower.transcriptsFolder());
    },
    ...changes,
  });

  return follower;
}
