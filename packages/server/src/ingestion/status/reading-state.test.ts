import { expect, test } from "vitest";

import { LastingProblem } from "../../transcripts";
import { FileSetAside, IngestionStatus } from "./ingestion-status";
import { ReadingController } from "./reading-controller";
import { readingStateOf } from "./reading-state";
import { CountedSmallFileProblem } from "./small-file-problems";
import { AgentFileProblem, FollowingProblem, ReadingState } from "@claude-lens/contract";

const NOTHING_WRONG: IngestionStatus = {
  activity: { name: "following" },
  filesSetAside: [],
  followingProblems: [],
  smallFileProblems: [],
  listenerFailure: null,
};

test("a page is shown all that went wrong, and no path", async (): Promise<void> => {
  const status: IngestionStatus = {
    activity: { name: "paused", failure: { errorClass: "TypeError", code: null, message: null, time: new Date(1000) } },
    filesSetAside: [aFileSetAside({ agentId: "7" })],
    followingProblems: [aProblem({})],
    smallFileProblems: [{ kind: "unknownPart", name: "ovenLight", fileCount: 3 }],
    listenerFailure: {
      failure: { errorClass: "RangeError", code: "5", message: "It is known.", time: new Date(4000) },
      count: 2,
    },
  };

  const answer: Response = await new ReadingController({ status: (): IngestionStatus => status }).routes().request("/");

  const text: string = await answer.text();
  expect(JSON.parse(text)).toEqual({
    activity: "paused",
    pausedBy: { errorClass: "TypeError", code: null, message: null, time: "1970-01-01T00:00:01.000Z" },
    transcriptsFolder: "present",
    filesSetAside: {
      items: [
        {
          sessionId: "session-1",
          agentId: "7",
          failure: { errorClass: "TypeError", code: "E1", message: null, time: "1970-01-01T00:00:02.000Z" },
        },
      ],
      total: 1,
    },
    problems: {
      items: [{ kind: "unreadableFile", code: "EACCES", sessionId: "session-1", since: "1970-01-01T00:00:03.000Z" }],
      total: 1,
    },
    agentFileProblems: { items: [{ kind: "unknownPart", name: "ovenLight", files: 3 }], total: 1 },
    noticeFailure: {
      failure: { errorClass: "RangeError", code: "5", message: "It is known.", time: "1970-01-01T00:00:04.000Z" },
      count: 2,
    },
  });
  expect(text).not.toContain("SECRET");
});

test.each(["following", "reading", "stopped"] as const)(
  "a reading that is %s pauses for nothing",
  (name: IngestionName): void => {
    expect(readingStateOf({ ...NOTHING_WRONG, activity: { name } })).toEqual({
      activity: name,
      pausedBy: null,
      transcriptsFolder: "present",
      filesSetAside: { items: [], total: 0 },
      problems: { items: [], total: 0 },
      agentFileProblems: { items: [], total: 0 },
      noticeFailure: null,
    });
  },
);

test.each([null, "EMFILE"])(
  "a missing folder of the transcripts is a state and no problem, and a notWatched with the code %s stays one",
  (code: string | null): void => {
    const state: ReadingState = readingStateOf({
      ...NOTHING_WRONG,
      followingProblems: [
        aProblem({ path: ".", reason: "unreadableFolder", code: "ENOENT" }),
        aProblem({ path: ".", reason: "notWatched", code: "ENOENT" }),
        aProblem({ path: ".", reason: "notWatched", code }),
      ],
    });

    expect(state.transcriptsFolder).toBe("missing");
    expect(state.problems).toMatchObject({ items: [{ kind: "notWatched", code }], total: 1 });
  },
);

test.each<Pick<LastingProblem, "path" | "reason" | "code">>([
  { path: ".", reason: "unreadableFolder", code: "EACCES" },
  { path: ".", reason: "unreadableFolder", code: "ENOTDIR" },
  { path: ".", reason: "notWatched", code: "ENOENT" },
  { path: "bakery", reason: "unreadableFolder", code: "ENOENT" },
])(
  "$reason of $path with $code is a problem, and no missing folder",
  (problem: Pick<LastingProblem, "path" | "reason" | "code">): void => {
    const state: ReadingState = readingStateOf({ ...NOTHING_WRONG, followingProblems: [aProblem(problem)] });

    expect(state.transcriptsFolder).toBe("present");
    expect(state.problems).toMatchObject({ items: [{ kind: problem.reason, code: problem.code }], total: 1 });
  },
);

test("a code that does not look like a name is held back", (): void => {
  const state: ReadingState = readingStateOf({
    ...NOTHING_WRONG,
    followingProblems: [aProblem({ code: "SECRET words" }), aProblem({ code: null })],
  });

  expect(state.problems.items.map(({ code }: FollowingProblem): string | null => code)).toEqual(["<withheld>", null]);
});

test("of a long list the newest 100 are shown, in the same order whatever the order they are kept in", (): void => {
  const problems: LastingProblem[] = Array.from({ length: 150 }, (_: unknown, index: number): LastingProblem =>
    // Two of them have each time.
    aProblem({ sessionId: `session-${String(index).padStart(3, "0")}`, since: new Date(Math.floor(index / 2)) }),
  );
  const files: FileSetAside[] = Array.from({ length: 101 }, (_: unknown, index: number): FileSetAside =>
    aFileSetAside({ sessionId: `session-${index}`, time: new Date(index) }),
  );
  const small: CountedSmallFileProblem[] = Array.from(
    { length: 101 },
    (_: unknown, index: number): CountedSmallFileProblem => ({
      kind: "unknownPart",
      name: `part-${index}`,
      fileCount: index + 1,
    }),
  );

  const state: ReadingState = readingStateOf({
    ...NOTHING_WRONG,
    filesSetAside: files,
    followingProblems: problems,
    smallFileProblems: small,
  });
  const again: ReadingState = readingStateOf({ ...NOTHING_WRONG, followingProblems: problems.toReversed() });

  const sessionIds: (string | null)[] = state.problems.items.map(
    ({ sessionId }: FollowingProblem): string | null => sessionId,
  );
  expect(sessionIds.slice(0, 4)).toEqual(["session-148", "session-149", "session-146", "session-147"]);
  expect(sessionIds).toHaveLength(100);
  expect(state.problems.total).toBe(150);
  expect(again.problems).toEqual(state.problems);
  expect(state.filesSetAside).toMatchObject({ total: 101 });
  expect(state.filesSetAside.items).toHaveLength(100);
  expect(state.filesSetAside.items[0]?.sessionId).toBe("session-100");
  expect(state.agentFileProblems).toMatchObject({ total: 101 });
  expect(state.agentFileProblems.items.map(({ files: count }: AgentFileProblem): number => count).slice(0, 2)).toEqual([
    101, 100,
  ]);
});

type IngestionName = "following" | "reading" | "stopped";

function aProblem(changes: Partial<LastingProblem>): LastingProblem {
  return {
    path: "SECRET/session-1.jsonl",
    reason: "unreadableFile",
    code: "EACCES",
    sessionId: "session-1",
    hidesTranscript: true,
    since: new Date(3000),
    ...changes,
  };
}

function aFileSetAside({
  sessionId = "session-1",
  agentId = null,
  time = new Date(2000),
}: {
  sessionId?: string;
  agentId?: string | null;
  time?: Date;
}): FileSetAside {
  return {
    path: "SECRET/session-1.jsonl",
    sessionId,
    agentId,
    failure: { errorClass: "TypeError", code: "E1", message: null, time },
  };
}
