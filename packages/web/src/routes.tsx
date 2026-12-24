import { RouteObject } from "react-router";

import { framedRoutes } from "./frame";
import { SessionsPage } from "./sessions";
import { ThemeChoices } from "./theme";

/** Names every address of the app and the page that it shows. */
export function appRoutes(themeChoices: ThemeChoices): RouteObject[] {
  return framedRoutes([{ index: true, element: <SessionsPage /> }], themeChoices);
}
