import { ApiErrorFact, CallFact, RequestFact } from "./calls/call-facts";
import { PromptFact } from "./conversation/conversation-facts";
import { WorktreeFact } from "./session/session-facts";

export type { ApiErrorFact, CallFact, RequestFact } from "./calls/call-facts";
export type { PromptFact, TurnPosition } from "./conversation/conversation-facts";
export type { Worktree, WorktreeFact } from "./session/session-facts";

/** What a row of a transcript says, as far as the history needs it. The property `kind` tells the facts apart. */
export type TranscriptFact = CallFact | RequestFact | ApiErrorFact | PromptFact | WorktreeFact;
