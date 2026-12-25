import { QueryKey, useIsFetching } from "@tanstack/react-query";

import { ServerAnswers } from "./server-answers";
import { ShownAnswer, useServerAnswer } from "./use-server-answer";
import { SessionDetails } from "@claude-lens/contract";

/** How the keys of all sessions begin that are shown as a whole, for whoever learns that any of them can have changed. */
export const DETAILS_OF_SESSIONS: QueryKey = ["details"];

/** The key of one session that is shown as a whole, for whoever learns that this one has changed. */
export function detailsOfSession(id: string): QueryKey {
  return [...DETAILS_OF_SESSIONS, id];
}

/** Shows one session as a whole, or `null` when the server does not know it. */
export function useSessionDetails(server: ServerAnswers, id: string): ShownAnswer<SessionDetails | null> {
  return useServerAnswer(server, detailsOfSession(id), (): Promise<SessionDetails | null> => server.api.session(id));
}

/** Tells whether a request for one session as a whole is on its way. It only watches, and asks for nothing itself. */
export function useIsSessionOnItsWay({ client }: ServerAnswers, id: string): boolean {
  return useIsFetching({ queryKey: detailsOfSession(id), exact: true }, client) > 0;
}
