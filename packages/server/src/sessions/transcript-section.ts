import { ApiCall } from "./calls/api-call";
import { ApiError, ApiRequest } from "./calls/api-request";
import { ToolCall, ToolResult } from "./calls/tool-call";
import { Compaction } from "./conversation/compaction";
import { Message } from "./conversation/message";
import { Recap } from "./conversation/recap";
import { Turn } from "./conversation/turn";
import { TurnEnd } from "./conversation/turn-end";
import { TranscriptIdentity } from "./fact-owner";
import { ReadingProgress } from "./reading-progress";
import { AgentStart, AgentType, MainAgentType } from "./session/agent-start";
import { CostTotal, SessionOrigin, SessionTitle, SessionWorktree } from "./session/session-facts";

/**
 * What was read of one transcript in one go. It is saved as a whole or not at all.
 *
 * The session and the agent say whose transcript the file is. Every fact says itself whose it is, because a file can hold
 * rows that were copied from another session. The lists are in the order of the file, because the last row of a call has
 * the last word on it.
 *
 * Saving holds the write lock, so a section should hold at most 2,500 calls or 25,000 rows of the transcript.
 */
export interface TranscriptSection extends TranscriptIdentity {
  /**
   * For each agent with a row of its own in this section, the surroundings of the earliest one. The earliest of all holds.
   * For each with a copied row, also those of the first copied one, which hold only while nothing else is known.
   */
  starts: AgentStart[];
  /** The types that rows of the conversation give their agents. */
  agentTypes: AgentType[];
  /** The types that the main conversation runs as. */
  mainAgentTypes: MainAgentType[];
  /** The turns that began. */
  turns: Turn[];
  /** Every prompt, those that start a turn included, every summary after a compaction and every queued message. */
  messages: Message[];
  /** The ends of turns. */
  turnEnds: TurnEnd[];
  /** The points where the conversation was replaced with a summary. */
  compactions: Compaction[];
  /** What a user who was away was told. */
  recaps: Recap[];
  /** The answered calls. Several can be the same call, because Claude Code writes one row for each block of an answer. */
  calls: ApiCall[];
  /** What the calls asked tools to do. */
  toolCalls: ToolCall[];
  /** What the tools gave back. */
  toolResults: ToolResult[];
  /** The requests that were sent. */
  requests: ApiRequest[];
  /** The errors that the API answered with. */
  apiErrors: ApiError[];
  /** The worktrees that a session entered. Leaving one is not kept. */
  worktrees: SessionWorktree[];
  /** The titles of a session. */
  titles: SessionTitle[];
  /** The sessions that a session derives from. */
  origins: SessionOrigin[];
  /** What a session has cost by Claude Code's own count. */
  costTotals: CostTotal[];
  /** Where the reading of the file stands after this section. */
  progress: ReadingProgress;
}
