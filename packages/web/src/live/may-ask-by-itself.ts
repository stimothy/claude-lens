import { SeenDocument } from "../api";
import { isCutOff, LiveUpdates } from "./live-updates";

/**
 * Tells whether a page may ask without being told to by the user. A page that nobody sees asks for everything once it is
 * seen. While no change reaches the page, it waits for the stream to open, which makes it ask for everything too.
 */
export function mayAskByItself(document: Pick<SeenDocument, "hidden">, live: Pick<LiveUpdates, "connection">): boolean {
  return !document.hidden && !isCutOff(live.connection);
}
