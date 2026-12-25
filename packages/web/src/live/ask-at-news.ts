import { QueryKey } from "@tanstack/react-query";

import {
  DETAILS_OF_SESSIONS,
  detailsOfSession,
  EVERYTHING,
  READING_STATE_KEY,
  RequestGate,
  SeenDocument,
  SESSION_LISTS,
} from "../api";
import { LiveUpdates, News } from "./live-updates";

/**
 * Has a page ask again for what the server says has changed. A page that nobody sees asks for nothing, because it asks for
 * everything once it is seen.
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
        changedDetails(news.sessionIds).forEach((questions: QueryKey): void => gate.askForNews(questions));
        break;
      case "running":
        gate.askForNews(SESSION_LISTS);
        gate.askForNews(DETAILS_OF_SESSIONS);
        break;
      case "reading":
        gate.askForNews(READING_STATE_KEY);
        break;
    }
  });
}

function changedDetails(sessionIds: string[] | null): QueryKey[] {
  return sessionIds === null ? [DETAILS_OF_SESSIONS] : sessionIds.map(detailsOfSession);
}
