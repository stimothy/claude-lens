import { QueryKey } from "@tanstack/react-query";

import { SessionListPlace } from "../api";
import { ServerAnswers } from "./server-answers";
import { ShownAnswer, useServerAnswer } from "./use-server-answer";
import { SessionList } from "@claude-lens/contract";

/** How the keys of all parts of the list of sessions begin, for whoever learns that the list has changed. */
export const SESSION_LISTS: QueryKey = ["sessions"];

/** Shows a part of the list of sessions. */
export function useSessionList(server: ServerAnswers, place: SessionListPlace): ShownAnswer<SessionList> {
  return useServerAnswer(server, [...SESSION_LISTS, place], (): Promise<SessionList> => server.api.sessions(place));
}
