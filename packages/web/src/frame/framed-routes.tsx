import { RouteObject } from "react-router";

import { ThemeChoices } from "../theme";
import { ErrorPage } from "./error-page";
import { Frame } from "./frame";
import { NotFoundPage } from "./not-found-page";

/** Puts pages into the frame, which stays when a page fails or an address belongs to none of them. */
export function framedRoutes(pages: RouteObject[], themeChoices: ThemeChoices): RouteObject[] {
  return [
    {
      element: <Frame themeChoices={themeChoices} />,
      children: [{ errorElement: <ErrorPage />, children: [...pages, { path: "*", element: <NotFoundPage /> }] }],
    },
  ];
}
