import { QueryKey } from "@tanstack/react-query";

import { SeriesQuestion } from "../api";
import { ServerAnswers } from "./server-answers";
import { ShownAnswer, useServerAnswer } from "./use-server-answer";
import { SessionSeries } from "@claude-lens/contract";

/** How the keys of all sessions begin that are shown over time, for whoever learns that any of them can have changed. */
export const SERIES_OF_SESSIONS: QueryKey = ["series"];

/** How the key of one session begins that is shown over time, for whoever learns that this one has changed. */
export function seriesOfSession(id: string): QueryKey {
  return [...SERIES_OF_SESSIONS, id];
}

/** Shows the calls of one session over time, or `null` when the server does not know the session. */
export function useSessionSeries(
  server: ServerAnswers,
  { id, points }: SeriesQuestion,
): ShownAnswer<SessionSeries | null> {
  return useServerAnswer(server, [...seriesOfSession(id), { points }], (): Promise<SessionSeries | null> =>
    server.api.series({ id, points }),
  );
}
