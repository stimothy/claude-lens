import { Page } from "../frame";

/** The first page. It is going to list the sessions, once the server can be asked for them. */
export function SessionsPage(): React.ReactElement {
  return (
    <Page title="Sessions">
      <p>There is nothing to show yet: the list of sessions is not built.</p>
    </Page>
  );
}
