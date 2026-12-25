import { QueryClient } from "@tanstack/react-query";

import { Api } from "../api";
import { createQueryClient } from "./query-client";
import { RequestGate } from "./request-gate";

/** What all pages share to ask the server and to hold what it has answered. */
export interface ServerAnswers {
  /** Sends the requests. */
  api: Api;
  /** Holds the answers, also while no page shows them. */
  client: QueryClient;
  /** Starts every request but the first one of what begins to be shown. */
  gate: RequestGate;
}

/**
 * Begins without any answer.
 *
 * @param api - The way to the server.
 * @param mayAskByItself - What the `RequestGate` needs to know of the page.
 */
export function holdServerAnswers(api: Api, mayAskByItself: () => boolean): ServerAnswers {
  const client: QueryClient = createQueryClient();

  return { api, client, gate: new RequestGate(client, mayAskByItself) };
}
