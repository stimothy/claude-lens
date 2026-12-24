import { PricedCall } from "../pricing";

/**
 * An answered API call, as the history keeps it.
 *
 * It holds everything that its price depends on and neither its BITE nor its cost, because these are worked out from the
 * call and the model catalog each time.
 */
export interface ApiCall extends PricedCall {
  /** Identifies the call, also in a copy of its transcript. */
  messageId: string;
  /** The request that the call answers, where the transcript says so. */
  requestId: string | null;
  /** The turn of the agent that needed the call, or `null` for a call before the first turn. */
  turnIndex: number | null;
  /** Why the model stopped writing. */
  stopReason: string | null;
  /** The effort that the model was asked to put in. */
  effort: string | null;
  /** How many of the output tokens the model spent on thinking. */
  thinkingTokens: number | null;
  /** How many web searches the call made, each of which is billed beside the tokens. */
  webSearches: number | null;
  /** The paths of the parts of the usage that the reader did not know. With any, the price of the call is in doubt. */
  unknownUsageParts: string[];
}
