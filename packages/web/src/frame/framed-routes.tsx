import { RouteObject } from "react-router";

import { ErrorPage } from "./error-page";
import { Frame, FrameProps } from "./frame";
import { NotFoundPage } from "./not-found-page";

/** Puts pages into the frame, which stays when a page fails or an address belongs to none of them. */
export function framedRoutes(pages: RouteObject[], frame: FrameProps): RouteObject[] {
  return [
    {
      element: <Frame {...frame} />,
      children: [{ errorElement: <ErrorPage />, children: [...pages, { path: "*", element: <NotFoundPage /> }] }],
    },
  ];
}
