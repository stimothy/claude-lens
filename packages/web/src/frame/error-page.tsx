import { Page } from "./page";

/** Stands in for a page that failed while it was shown. The router has written the error to the browser's console. */
export function ErrorPage(): React.ReactElement {
  return (
    <Page title="Something went wrong">
      <p role="alert">This page could not be shown. The console of the browser holds the error.</p>
    </Page>
  );
}
