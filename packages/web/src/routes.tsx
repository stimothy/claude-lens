import { RouteObject } from "react-router";

import { ConnectionNotice, StopButton } from "./connection";
import { ADDRESS_OF_MEANING, MeaningPage } from "./figures";
import { framedRoutes } from "./frame";
import { ReadingLine } from "./reading";
import { SessionPage, SessionsPage, SessionsPageProps } from "./sessions";
import { ThemeChoices } from "./theme";

/** What the pages and their frame need from the code that starts the app. */
export interface AppRoutesProps extends SessionsPageProps {
  /** Keeps what the user chooses in the theme menu. */
  themeChoices: ThemeChoices;
}

/** Names every address of the app and the page that it shows. */
export function appRoutes({ themeChoices, server, live, formats }: AppRoutesProps): RouteObject[] {
  return framedRoutes(
    [
      { index: true, element: <SessionsPage server={server} live={live} formats={formats} /> },
      { path: "sessions/:id", element: <SessionPage server={server} live={live} formats={formats} /> },
      { path: ADDRESS_OF_MEANING, element: <MeaningPage /> },
    ],
    {
      themeChoices,
      actions: <StopButton server={server} live={live} />,
      notice: <ConnectionNotice live={live} />,
      state: <ReadingLine server={server} live={live} />,
    },
  );
}
