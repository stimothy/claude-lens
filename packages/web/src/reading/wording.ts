import { AgentFileProblem, FollowingProblemKind, ReadingActivity } from "@claude-lens/contract";

/** Every text about the reading of the transcripts. This is the one place to change them. */
export const WORDING = {
  activity: {
    following: null,
    paused:
      "Reading is paused, because the history cannot be saved at the moment. It is tried again by itself, and the figures can be behind.",
    reading: "The transcripts are still being read, so sessions can be missing and figures can still grow.",
    stopped: "The transcripts are not being read at the moment, so the figures can be behind.",
  } satisfies Record<ReadingActivity, string | null>,
  missingFolder: "There is no folder .claude/projects in your home folder yet. claude-lens goes on looking for it.",
  reason: (failure: string): string => `The reason: ${failure}`,
  notKnown: "Whether the transcripts are read at the moment is not known.",

  filesSetAside: (files: string, isOne: boolean): string =>
    isOne
      ? "1 transcript could not be saved in full, so its session is incomplete."
      : `${files} transcripts could not be saved in full, so their sessions are incomplete.`,
  problems: (problems: string, isOne: boolean): string =>
    `${problems} ${isOne ? "problem" : "problems"} with following the transcripts.`,
  agentFileProblems: (problems: string, isOne: boolean): string =>
    `${problems} ${isOne ? "problem" : "problems"} with the small files about agents.`,
  pagesNotTold: (problems: string, isOne: boolean): string =>
    `${problems} ${isOne ? "problem" : "problems"} with telling the pages of a change, so a page can be out of date until it is loaded anew.`,
  onlyTheFirst: (items: string): string => `Only the first ${items} are shown.`,

  lastFailure: (failure: string): string => `The last one: ${failure}`,
  countedSinceStart: "Counted since claude-lens was started.",

  session: (id: string): string => `Session ${id}`,
  agent: (id: string): string => `agent ${id}`,
  problem: {
    agentFileTooLong: "The small file about an agent is too long to be read.",
    notAFile: "Something that is no file stands in the place of one, and is not read.",
    notWatched: "The system does not tell of changes, so they are found a little later.",
    symbolicLink: "A link stands where a transcript or a folder can be, and is not followed.",
    unknownFile: "A file stands where no transcript is expected, and is not read.",
    unreadableFile: "A file cannot be opened.",
    unreadableFolder: "A folder cannot be listed, so nothing in it is read.",
  } satisfies Record<FollowingProblemKind, string>,
  agentFileProblem: {
    unknownPart: (name: string | null): string =>
      name === null ? "A part is unknown or missing" : `The part "${name}" is unknown or missing`,
    unreadableFile: (name: string | null): string =>
      name === null ? "The file is no JSON object" : `The file cannot be read because of the part "${name}"`,
    unsavedFile: (name: string | null): string =>
      name === null ? "The file could not be saved" : `The file could not be saved because of ${name}`,
  } satisfies Record<AgentFileProblem["kind"], unknown>,
  inFiles: (files: string, isOne: boolean): string => `in ${files} ${isOne ? "file" : "files"}`,
} as const;
