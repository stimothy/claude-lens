import { StrictMode } from "react";
import { DataRouter } from "react-router";
import { RouterProvider } from "react-router/dom";

/** What the app needs from the code that starts it. */
export interface AppProps {
  /** Decides which page is shown: by the browser's address, or by one held in memory in a story. */
  router: DataRouter;
}

/** The whole app. */
export function App({ router }: AppProps): React.ReactElement {
  return (
    <StrictMode>
      <RouterProvider router={router} />
    </StrictMode>
  );
}
