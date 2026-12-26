import { Excerpt, ReadingFailure, ReadingState } from "@claude-lens/contract";

/** A made-up reading that has caught up and has met nothing that is wrong. A test names only what it is about. */
export function aReading(differences: Partial<ReadingState> = {}): ReadingState {
  return {
    activity: "following",
    pausedBy: null,
    transcriptsFolder: "present",
    filesSetAside: anExcerpt([]),
    problems: anExcerpt([]),
    agentFileProblems: anExcerpt([]),
    noticeFailure: null,
    ...differences,
  };
}

/** A made-up failure whose message the server holds back. */
export function aFailure(differences: Partial<ReadingFailure> = {}): ReadingFailure {
  return {
    errorClass: "MadeUpError",
    code: "MADE_UP",
    message: null,
    time: "2026-12-24T10:05:00.000Z",
    ...differences,
  };
}

/** The start of a made-up list, which is the whole list unless a test says how long that is. */
export function anExcerpt<Item>(items: Item[], total: number = items.length): Excerpt<Item> {
  return { items, total };
}
