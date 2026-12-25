import { EVERYTHING, READING_STATE_KEY, RequestGate, SeenDocument, SESSION_LISTS } from "../api";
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
      // Any change can move a session to another place in the list, so its ID does not matter here.
      case "sessions":
      case "running":
        gate.askForNews(SESSION_LISTS);
        break;
      case "reading":
        gate.askForNews(READING_STATE_KEY);
        break;
    }
  });
}
