import { ApiCall } from "./api-call";
import { ReadingProgress } from "./reading-progress";

/**
 * What was read of the transcript of one agent in one go. It is saved as a whole or not at all.
 *
 * The lists are in the order of the file, because the last row of a call has the last word on it.
 */
export interface TranscriptSection {
  /** The session that the transcript belongs to, by the ID that Claude Code gave it. */
  sessionId: string;
  /** The agent whose transcript it is, by the ID that Claude Code gave it, or `null` for the main conversation. */
  agentId: string | null;
  /** How the agent started, or `null` when this section does not begin at the start of the transcript. */
  start: AgentStart | null;
  /** The turns that began. */
  turns: Turn[];
  /** The answered calls. Several can be the same call, because Claude Code writes one row for each block of an answer. */
  calls: ApiCall[];
  /** The requests that were sent. */
  requests: ApiRequest[];
  /** The errors that the API answered with. */
  apiErrors: ApiError[];
  /** The worktrees that the session entered. Leaving one is not kept. */
  worktrees: SessionWorktree[];
  /** Where the reading of the file stands after this section. */
  progress: ReadingProgress;
}

/** The surroundings that an agent started in, from the first row of its transcript that names them. */
export interface AgentStart {
  /** When that row was written. */
  time: Date;
  /** The folder that the agent was in. That of the main conversation is one of the values that tell the project. */
  folder: string;
  /** What Claude Code named as the Git branch. It can be `HEAD`, which names no branch. */
  branch: string | null;
  /** The version of Claude Code. */
  version: string | null;
  /** How Claude Code was started, such as `cli`. */
  entrypoint: string | null;
  /** The kind of session in Claude Code's own words, such as `bg`. */
  sessionKind: string | null;
}

/** The work that follows one prompt, whoever sent it, until Claude is done with it. */
export interface Turn {
  /** The number of the turn: Claude Code's own in the main conversation, and a running one in every other agent. */
  turnIndex: number;
  /** How many prompts the user had sent up to and including this turn, which only the main conversation says. */
  promptIndex: number | null;
  /** Identifies the prompt that started the turn, by the ID of its row. */
  promptRowUuid: string;
  /** When that prompt was sent. */
  time: Date;
  /** Who sent the prompt, in Claude Code's own words, such as `human` or `peer`. */
  origin: string | null;
  /** How the prompt came in, in Claude Code's own words, such as `typed` or `queued`. */
  promptSource: string | null;
  /** What wrote the row, in Claude Code's own words, such as `harness` for a note of Claude Code itself. */
  rowSource: string | null;
  /** The text of the prompt. Only that of the prompt that starts the first turn of a session is kept. */
  initialText: string | null;
}

/** A request that was sent to the API. One that no call answers has failed, was stopped or is still running. */
export interface ApiRequest {
  /** Identifies the request. */
  requestId: string;
  /** The turn of the agent that the request was sent in, or `null` before the first one. */
  turnIndex: number | null;
  /** When the request was sent. */
  time: Date;
  /** The model that was asked. */
  model: string;
  /** Which part of Claude Code sent the request, such as `repl_main_thread`. */
  source: string;
}

/** An error that the API answered a request with. */
export interface ApiError {
  /** Identifies the error, by the ID of its row. */
  rowUuid: string;
  /** The turn of the agent that the error came in, or `null` before the first one. */
  turnIndex: number | null;
  /** The request that failed, where the transcript says so. */
  requestId: string | null;
  /** When the error came. */
  time: Date;
  /** The short name of the error, such as `overloaded`. */
  errorCode: string | null;
}

/** A Git worktree that a session has worked in. */
export interface SessionWorktree {
  /** The folder of the worktree. */
  path: string;
  /** The name that Claude Code gave the worktree. */
  name: string;
  /** The branch that the worktree was entered with. */
  branch: string | null;
  /** The folder that the session was in before it first entered a worktree, which tells its project. */
  folderBeforeEntering: string;
}
