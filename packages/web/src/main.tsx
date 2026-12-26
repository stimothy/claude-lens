import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";

import { ServerAnswers } from "./api";
import { askWhenSeen } from "./api/asking/ask-when-seen";
import { holdServerAnswers } from "./api/asking/server-answers";
import { HttpApi } from "./api/http-api";
import { App } from "./app";
import { Formats } from "./figures";
import { askAtNews } from "./live/ask-at-news";
import { BrowserEventSource } from "./live/browser/browser-event-source";
import { BrowserLeaderLock } from "./live/browser/browser-leader-lock";
import { BrowserPageChannel } from "./live/browser/browser-page-channel";
import { mayAskByItself } from "./live/may-ask-by-itself";
import { SHARED_NAME } from "./live/sharing/page-message";
import { runLater } from "./live/sharing/run-later";
import { shareWhileShown } from "./live/sharing/share-while-shown";
import { SharedLiveUpdates } from "./live/sharing/shared-live-updates";
import { appRoutes } from "./routes";
import { LocalStorageThemeChoices } from "./theme/local-storage-theme-choices";
import "./theme/font.css";
import "./theme/sizes.css";
import "./theme/theme.css";

const root: HTMLElement | null = document.getElementById("root");
if (root === null) {
  throw new Error('The page has no element with the ID "root" to put the app into.');
}

const live = new SharedLiveUpdates({
  lock: new BrowserLeaderLock(SHARED_NAME),
  channel: BrowserPageChannel.join(SHARED_NAME),
  source: new BrowserEventSource(),
  runLater,
  isVisible: (): boolean => !document.hidden,
});
const server: ServerAnswers = holdServerAnswers(new HttpApi(), (): boolean => mayAskByItself(document, live));
askWhenSeen(server.gate, document, window);
askAtNews(live, server.gate, document);
shareWhileShown(live, document, window);

const themeChoices = new LocalStorageThemeChoices();
const formats = new Formats();
createRoot(root).render(<App router={createBrowserRouter(appRoutes({ themeChoices, server, live, formats }))} />);
