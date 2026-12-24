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

/** What a row of a transcript says, as far as the history needs it. The property `kind` tells the facts apart. */
export type TranscriptFact =
  | CallFact
  | ToolResultsFact
  | RequestFact
  | ApiErrorFact
  | PromptFact
  | QueuedMessageFact
  | TurnEndFact
  | CompactionFact
  | RecapFact
  | WorktreeFact
  | MainAgentFact
  | DerivedFromFact
  | TitleFact
  | CostTotalFact;
