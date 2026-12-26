import { shortNameOrWithheld } from "../../disclosure";
import { LastingProblem } from "../../transcripts";
import { IngestionFailure } from "./ingestion-failure";
import { FileSetAside, IngestionStatus, ListenerFailure } from "./ingestion-status";
import { CountedSmallFileProblem } from "./small-file-problems";
import {
  AgentFileProblem,
  Excerpt,
  FileSetAside as ShownFileSetAside,
  FollowingProblem,
  NoticeFailure,
  ReadingFailure,
  ReadingState,
} from "@claude-lens/contract";

const MOST_ITEMS = 100;
// How the path of a problem names the folder of all projects.
const ALL_PROJECTS = ".";
// What the system answers when nothing is there under a path.
const NOT_THERE = "ENOENT";

interface Ranked<Item> {
  item: Item;
  rank: number | string;
  text: string;
}

/**
 * Makes of the status what a page is shown. A path stays here, because it can name a folder of the user, and so does what
 * is no name. A missing folder of the transcripts becomes a state, because Claude Code makes it when it is first used.
 */
export function readingStateOf({
  activity,
  filesSetAside,
  followingProblems,
  smallFileProblems,
  listenerFailure,
}: IngestionStatus): ReadingState {
  const isFolderMissing: boolean = followingProblems.some(tellsOfMissingFolder);
  const problems: LastingProblem[] = isFolderMissing ? withoutMissingFolder(followingProblems) : followingProblems;

  return {
    activity: activity.name,
    pausedBy: activity.name === "paused" ? failureOf(activity.failure) : null,
    transcriptsFolder: isFolderMissing ? "missing" : "present",
    filesSetAside: excerptOf(filesSetAside.map(fileOf), timeOfFailure),
    problems: excerptOf(problems.map(problemOf), timeOfProblem),
    agentFileProblems: excerptOf(smallFileProblems.map(agentFileProblemOf), filesWithProblem),
    noticeFailure: listenerFailure === null ? null : noticeFailureOf(listenerFailure),
  };
}

/** Only the list can tell that the folder is missing: a watch can have been refused a moment before the folder was made. */
function tellsOfMissingFolder({ path, reason, code }: LastingProblem): boolean {
  return path === ALL_PROJECTS && reason === "unreadableFolder" && code === NOT_THERE;
}

/** Leaves out that the missing folder can be neither listed nor watched. Nothing below it was listed, so no other path is met. */
function withoutMissingFolder(problems: LastingProblem[]): LastingProblem[] {
  return problems.filter(({ code }: LastingProblem): boolean => code !== NOT_THERE);
}

function failureOf({ errorClass, code, message, time }: IngestionFailure): ReadingFailure {
  return { errorClass, code, message, time: time.toISOString() };
}

function fileOf({ sessionId, agentId, failure }: FileSetAside): ShownFileSetAside {
  return { sessionId, agentId, failure: failureOf(failure) };
}

function problemOf({ reason, code, sessionId, since }: LastingProblem): FollowingProblem {
  return {
    kind: reason,
    code: code === null ? null : shortNameOrWithheld(code),
    sessionId,
    since: since.toISOString(),
  };
}

function agentFileProblemOf({ kind, name, fileCount }: CountedSmallFileProblem): AgentFileProblem {
  return { kind, name, files: fileCount };
}

function noticeFailureOf({ failure, count }: ListenerFailure): NoticeFailure {
  return { failure: failureOf(failure), count };
}

/** Takes the items with the highest rank, and among equals goes by all that is shown, so that every request shows the same. */
function excerptOf<Item>(items: Item[], rankOf: (item: Item) => number | string): Excerpt<Item> {
  const ranked: Ranked<Item>[] = items.map((item: Item): Ranked<Item> => ({
    item,
    rank: rankOf(item),
    text: JSON.stringify(item),
  }));
  ranked.sort(
    (one: Ranked<Item>, other: Ranked<Item>): number => compare(other.rank, one.rank) || compare(one.text, other.text),
  );

  return { items: ranked.slice(0, MOST_ITEMS).map(({ item }: Ranked<Item>): Item => item), total: items.length };
}

function timeOfFailure({ failure }: ShownFileSetAside): string {
  return failure.time;
}

function timeOfProblem({ since }: FollowingProblem): string {
  return since;
}

function filesWithProblem({ files }: AgentFileProblem): number {
  return files;
}

function compare(one: number | string, other: number | string): number {
  if (one === other) {
    return 0;
  }

  return one < other ? -1 : 1;
}
