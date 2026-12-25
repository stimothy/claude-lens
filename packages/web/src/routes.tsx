import { RouteObject } from "react-router";

import { framedRoutes } from "./frame";
import { SessionPage, SessionsPage, SessionsPageProps } from "./sessions";
import { ThemeChoices } from "./theme";

/** What the pages and their frame need from the code that starts the app. */
export interface AppRoutesProps extends SessionsPageProps {
  /** Keeps what the user chooses in the theme switch. */
  themeChoices: ThemeChoices;
}

/** Names every address of the app and the page that it shows. */
export function appRoutes({ themeChoices, server, formats }: AppRoutesProps): RouteObject[] {
  return framedRoutes(
    [
      { index: true, element: <SessionsPage server={server} formats={formats} /> },
      { path: "sessions/:id", element: <SessionPage /> },
    ],
    themeChoices,
  );
}
