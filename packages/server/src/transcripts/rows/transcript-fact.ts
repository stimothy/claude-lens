import { ApiErrorFact, CallFact, RequestFact, ToolResultsFact } from "./calls/call-facts";
import {
  CompactionFact,
  PromptFact,
  QueuedMessageFact,
  RecapFact,
  TurnEndFact,
} from "./conversation/conversation-facts";
import { CostTotalFact, DerivedFromFact, MainAgentFact, TitleFact, WorktreeFact } from "./session/session-facts";

export type {
  ApiErrorFact,
  CallFact,
  PartCount,
  RequestFact,
  ToolCall,
  ToolResult,
  ToolResultsFact,
} from "./calls/call-facts";
export type {
  CompactionFact,
  PromptFact,
  QueuedMessageFact,
  RecapFact,
  TurnEndFact,
  TurnPosition,
} from "./conversation/conversation-facts";
export type {
  CostTotalFact,
  DerivedFromFact,
  MainAgentFact,
  ModelCostTotal,
  NamedSession,
  TitleFact,
  Worktree,
  WorktreeFact,
} from "./session/session-facts";

/** What a row of the conversation says. Where it belongs stands in the context of the row and not in the fact. */
export type ConversationRowFact =
  CallFact | ToolResultsFact | ApiErrorFact | PromptFact | QueuedMessageFact | TurnEndFact | CompactionFact | RecapFact;

/** What a row that is not part of the conversation says. The fact itself names its session. */
export type StandaloneRowFact =
  RequestFact | WorktreeFact | MainAgentFact | DerivedFromFact | TitleFact | CostTotalFact;

/** What a row of a transcript says, as far as the history needs it. The property `kind` tells the facts apart. */
export type TranscriptFact = ConversationRowFact | StandaloneRowFact;
