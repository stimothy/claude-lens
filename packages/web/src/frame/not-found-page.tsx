import { Link } from "react-router";

import { Page } from "./page";

/** Answers an address that belongs to no page. */
export function NotFoundPage(): React.ReactElement {
  return (
    <Page title="Page not found">
      <p>
        There is no page at this address. <Link to="/">Go to the first page</Link>
      </p>
    </Page>
  );
}
