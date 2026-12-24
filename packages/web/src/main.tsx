import { createRoot } from "react-dom/client";
import { createBrowserRouter } from "react-router";

import { App } from "./app";
import { appRoutes } from "./routes";
import { LocalStorageThemeChoices } from "./theme/local-storage-theme-choices";
import "./theme/theme.css";

const root: HTMLElement | null = document.getElementById("root");
if (root === null) {
  throw new Error('The page has no element with the ID "root" to put the app into.');
}

createRoot(root).render(<App router={createBrowserRouter(appRoutes(new LocalStorageThemeChoices()))} />);
