import { QueryKey } from "@tanstack/react-query";

import {
  DETAILS_OF_SESSIONS,
  EVERYTHING,
  READING_STATE_KEY,
  RequestGate,
  SeenDocument,
  SERIES_OF_SESSIONS,
  seriesOfSession,
  SESSION_LISTS,
} from "../api";
import { LiveUpdates, News } from "./live-updates";

/**
 * Has a page ask again for what the server says has changed. A page that nobody sees asks for nothing, because it asks for
 * everything once it is seen. No event tells of the settings of Claude Code or of the size of the history, so the page for
 * the settings asks for them only when it is shown and with everything else.
 */
export function askAtNews(
  live: Pick<LiveUpdates, "onNews">,
  gate: Pick<RequestGate, "askAgain" | "askForNews">,
  document: Pick<SeenDocument, "hidden">,
): void {
  live.onNews((news: News): void => {
    switch (news.kind) {
      case "everything":
        if (!document.hidden) {
          gate.askAgain(EVERYTHING);
        }
        break;
      case "sessions":
        // Any change can move a session to another place in the list, so its ID does not matter there.
        gate.askForNews(SESSION_LISTS);
        // A branch names the session that it was branched from, which can be any of these. The answer that says so can still
        // be on its way, so the page cannot leave the others out.
        gate.askForNews(DETAILS_OF_SESSIONS);
        callsOf(news.sessionIds).forEach((questions: QueryKey): void => gate.askForNews(questions));
        break;
      case "running":
        // The calls of a session over time say nothing of whether it runs.
        gate.askForNews(SESSION_LISTS);
        gate.askForNews(DETAILS_OF_SESSIONS);
        break;
      case "reading":
        gate.askForNews(READING_STATE_KEY);
        break;
    }
  });
}

function callsOf(sessionIds: string[] | null): QueryKey[] {
  return sessionIds === null ? [SERIES_OF_SESSIONS] : sessionIds.map(seriesOfSession);
}
