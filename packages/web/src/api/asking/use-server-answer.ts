import { QueryKey, useQuery, UseQueryResult } from "@tanstack/react-query";
import { Dispatch, SetStateAction, useState } from "react";

import { ServerAnswers } from "./server-answers";

/** An answer of the server as a page shows it. It can hold an older answer beside the failure of the last request. */
export interface ShownAnswer<Answer> {
  /** The last good answer, or `undefined` as long as there is none. */
  answer: Answer | undefined;
  /** Why the last request that has ended brought no answer, or `null` if it did. It stays while the next one runs. */
  failure: Error | null;
  /** Asks again at the wish of the user. */
  askAgain: () => void;
}

type State<Value> = [Value, Dispatch<SetStateAction<Value>>];

/**
 * Shows an answer and asks for it when it begins to be shown, whatever is held already.
 *
 * @param server - Holds the answers and starts the requests.
 * @param queryKey - Names the answer. Whoever learns of a change asks again by the beginning of it.
 * @param ask - Sends one request.
 */
export function useServerAnswer<Answer>(
  server: ServerAnswers,
  queryKey: QueryKey,
  ask: () => Promise<Answer>,
): ShownAnswer<Answer> {
  const { client, gate }: ServerAnswers = server;
  const { data, error, status }: UseQueryResult<Answer> = useQuery({ queryKey, queryFn: ask }, client);
  const [lastFailure, setLastFailure]: State<Error | null> = useState<Error | null>(null);

  // Without an older answer, the library forgets the failure as soon as it asks again. A notice would then come and go
  // with every attempt, and a screen reader would read it out each time.
  const failure: Error | null = status === "pending" ? lastFailure : error;
  if (failure !== lastFailure) {
    setLastFailure(failure);
  }

  return { answer: data, failure, askAgain: (): void => gate.askAgain(queryKey) };
}
