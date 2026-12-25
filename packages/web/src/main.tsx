import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";

import { ServerAnswers } from "./api";
import { askWhenSeen } from "./api/asking/ask-when-seen";
import { holdServerAnswers } from "./api/asking/server-answers";
import { HttpApi } from "./api/http-api";
import { App } from "./app";
import { Formats } from "./figures";
import { appRoutes } from "./routes";
import { LocalStorageThemeChoices } from "./theme/local-storage-theme-choices";
import "./theme/theme.css";

const root: HTMLElement | null = document.getElementById("root");
if (root === null) {
  throw new Error('The page has no element with the ID "root" to put the app into.');
}

const server: ServerAnswers = holdServerAnswers(new HttpApi(), (): boolean => !document.hidden);
askWhenSeen(server.gate, document, window);

const themeChoices = new LocalStorageThemeChoices();
const formats = new Formats();
createRoot(root).render(<App router={createBrowserRouter(appRoutes({ themeChoices, server, formats }))} />);
