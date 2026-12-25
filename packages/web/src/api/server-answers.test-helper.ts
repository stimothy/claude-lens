import { Api } from "./api";
import { holdServerAnswers, ServerAnswers } from "./asking/server-answers";

/** Holds the answers of a server for a page that is always visible. */
export function heldAnswers(api: Api): ServerAnswers {
  return holdServerAnswers(api, (): boolean => true);
}
