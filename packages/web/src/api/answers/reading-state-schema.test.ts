import { expect, test } from "vitest";

import { aFailure, anExcerpt, aReading } from "../reading-state.test-helper";
import { pathsIn, withValueAt } from "./broken-answers.test-helper";
import { READING_STATE } from "./reading-state-schema";
import {
  AgentFileProblem,
  FollowingProblem,
  FollowingProblemKind,
  ReadingActivity,
  ReadingState,
  TranscriptsFolder,
} from "@claude-lens/contract";

const READING: ReadingState = aReading({
  activity: "paused",
  pausedBy: aFailure({ message: "The disk is full." }),
  filesSetAside: anExcerpt([{ sessionId: "a-session", agentId: "an-agent", failure: aFailure() }], 101),
  problems: anExcerpt([{ kind: "unreadableFile", code: "EACCES", sessionId: "a-session", since: aFailure().time }]),
  agentFileProblems: anExcerpt([{ kind: "unknownPart", name: "color", files: 3 }]),
  noticeFailure: { failure: aFailure(), count: 2 },
});

test("a state passes as it is", (): void => {
  const checked: ReadingState = READING_STATE.parse(READING);

  expect(checked).toEqual(READING);
});

test("a state passes with everything that can be unknown or missing", (): void => {
  const state: ReadingState = aReading({
    filesSetAside: anExcerpt([
      { sessionId: "a-session", agentId: null, failure: aFailure({ code: null, message: null }) },
    ]),
    problems: anExcerpt([{ kind: "notWatched", code: null, sessionId: null, since: aFailure().time }]),
    agentFileProblems: anExcerpt([{ kind: "unreadableFile", name: null, files: 1 }]),
  });

  const checked: ReadingState = READING_STATE.parse(state);

  expect(checked).toEqual(state);
});

test.each<ReadingActivity>(["following", "paused", "reading", "stopped"])(
  "the activity %s passes",
  (activity: ReadingActivity): void => {
    expect(READING_STATE.parse(aReading({ activity })).activity).toBe(activity);
  },
);

test.each<TranscriptsFolder>(["missing", "present"])(
  "a folder of the transcripts that is %s passes",
  (transcriptsFolder: TranscriptsFolder): void => {
    expect(READING_STATE.parse(aReading({ transcriptsFolder })).transcriptsFolder).toBe(transcriptsFolder);
  },
);

test.each<FollowingProblemKind>([
  "agentFileTooLong",
  "notAFile",
  "notWatched",
  "symbolicLink",
  "unknownFile",
  "unreadableFile",
  "unreadableFolder",
])("the problem %s passes", (kind: FollowingProblemKind): void => {
  const problem: FollowingProblem = { kind, code: null, sessionId: null, since: aFailure().time };

  const checked: ReadingState = READING_STATE.parse(aReading({ problems: anExcerpt([problem]) }));

  expect(checked.problems.items).toEqual([problem]);
});

test.each<AgentFileProblem["kind"]>(["unknownPart", "unreadableFile", "unsavedFile"])(
  "the problem %s of the small file of an agent passes",
  (kind: AgentFileProblem["kind"]): void => {
    const problem: AgentFileProblem = { kind, name: null, files: 1 };

    const checked: ReadingState = READING_STATE.parse(aReading({ agentFileProblems: anExcerpt([problem]) }));

    expect(checked.agentFileProblems.items).toEqual([problem]);
  },
);

test.each(pathsIn(READING))("a state without the right value at %s is refused", (path: string): void => {
  const missing: unknown = withValueAt(READING, path, undefined);
  const wrong: unknown = withValueAt(READING, path, true);

  expect(READING_STATE.safeParse(missing).success).toBe(false);
  expect(READING_STATE.safeParse(wrong).success).toBe(false);
});

test.each(["pausedBy.time", "problems.items.0.since"])(
  "a state whose %s is no moment is refused",
  (path: string): void => {
    const state: unknown = withValueAt(READING, path, "yesterday");

    expect(READING_STATE.safeParse(state).success).toBe(false);
  },
);
