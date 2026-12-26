import { RouteObject } from "react-router";

import { ConnectionNotice, StopButton } from "./connection";
import { ADDRESS_OF_MEANING, MeaningPage } from "./figures";
import { ADDRESS_OF_SETTINGS, framedRoutes } from "./frame";
import { ReadingLine } from "./reading";
import { SessionPage, SessionsPage, SessionsPageProps } from "./sessions";
import { SettingsPage } from "./settings";
import { ThemeChoices } from "./theme";

/** What the pages and their frame need from the code that starts the app. */
export interface AppRoutesProps extends SessionsPageProps {
  /** Keeps the theme and the color set that the user chooses. */
  themeChoices: ThemeChoices;
}

/** Names every address of the app and the page that it shows. */
export function appRoutes({ themeChoices, server, live, formats }: AppRoutesProps): RouteObject[] {
  return framedRoutes(
    [
      { index: true, element: <SessionsPage server={server} live={live} formats={formats} /> },
      { path: "sessions/:id", element: <SessionPage server={server} live={live} formats={formats} /> },
      { path: ADDRESS_OF_MEANING, element: <MeaningPage /> },
      {
        path: ADDRESS_OF_SETTINGS,
        element: <SettingsPage server={server} live={live} formats={formats} themeChoices={themeChoices} />,
      },
    ],
    {
      themeChoices,
      actions: <StopButton server={server} live={live} />,
      notice: <ConnectionNotice live={live} />,
      state: <ReadingLine server={server} live={live} />,
    },
  );
}
