import { PricedCall } from "../../../pricing";

/** A call as the history has it, with what its figures are worked out from. */
export interface RecordedCall extends PricedCall {
  /** How many web searches the call made, or `null` when the transcript does not say. */
  webSearches: number | null;
  /** Whether its usage had a part that the reader did not know, so that its price is worked out from the known ones. */
  isInDoubt: boolean;
}
