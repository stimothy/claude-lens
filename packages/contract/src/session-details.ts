import { SessionModel, SessionSummary } from "./session-summary";
import { TokenUsage } from "./session-usage";

/** What the price of a call depends on and the server may not know, beside the tokens. */
export type PriceProperty = "model" | "processingPlace" | "serviceTier" | "speed";

/** Calls that have no price for the same reason. */
export interface MissingPrice {
  /** What the server does not know a price for. */
  unknown: PriceProperty;
  /** How many calls that is so for. */
  calls: number;
}

/** How full the context of a session was at a call. */
export interface SessionContext {
  /** When the call was answered, in the form of ISO 8601. */
  answeredAt: string;
  /** The model that answered. */
  model: SessionModel;
  /**
   * How many tokens the model read for the call: the uncached input, what was written to the cache and what was read from
   * it. The status line of Claude Code counts the context in the same way. What the model wrote is not among them.
   */
  promptTokens: number;
  /** The tokens of the call by kind, with those that the model wrote. */
  tokens: TokenUsage;
}

/** The session that another one was branched from, as the page of the branch names it. */
export interface OriginalSession {
  /** The ID that Claude Code gave the session. */
  id: string;
  /** Its title by the rule of the list. It is `null` without one, and also when the history does not have the session. */
  title: string | null;
  /** Whether the history has the session, so that it has a page of its own. */
  isInHistory: boolean;
}

/** Everything that the server tells about one session as a whole. */
export interface SessionDetails extends SessionSummary {
  /** How many agents the session has started, without its main conversation. */
  agents: number;
  /** The context at the last call of the main conversation, or `null` when that has made no call yet. */
  context: SessionContext | null;
  /** Why calls have no price, the most frequent reason first. It is empty when every call has one. */
  missingPrices: MissingPrice[];
  /** How many rows of the transcripts the server could not read or did not know. What they said is missing here. */
  rowsNotUnderstood: number;
  /**
   * The session that this one was branched from, whose calls do not count here. For a branch of a branch it is the one
   * between. It is `null` when the server knows of none.
   */
  branchedFrom: OriginalSession | null;
}
