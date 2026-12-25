import { QueryKey, useQuery, UseQueryResult } from "@tanstack/react-query";
import { Dispatch, SetStateAction, useState } from "react";

import { SessionListPlace } from "../api";
import { ServerAnswers } from "./server-answers";
import { SessionList } from "@claude-lens/contract";

/** How the keys of all parts of the list of sessions begin, for whoever learns that the list has changed. */
export const SESSION_LISTS: QueryKey = ["sessions"];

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

/** Shows a part of the list of sessions and asks for it when it begins to be shown, whatever is held already. */
export function useSessionList(server: ServerAnswers, place: SessionListPlace): ShownAnswer<SessionList> {
  const { api, client, gate }: ServerAnswers = server;
  const queryKey: QueryKey = [...SESSION_LISTS, place];
  const { data, error, status }: UseQueryResult<SessionList> = useQuery(
    { queryKey, queryFn: (): Promise<SessionList> => api.sessions(place) },
    client,
  );
  const [lastFailure, setLastFailure]: State<Error | null> = useState<Error | null>(null);

  // Without an older answer, the library forgets the failure as soon as it asks again. A notice would then come and go
  // with every attempt, and a screen reader would read it out each time.
  const failure: Error | null = status === "pending" ? lastFailure : error;
  if (failure !== lastFailure) {
    setLastFailure(failure);
  }

  return { answer: data, failure, askAgain: (): void => gate.askAgain(queryKey) };
}
