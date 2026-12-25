import { Link } from "react-router";

import { Page } from "../frame";
import { NEWEST_SESSIONS } from "./places";
import { WORDING } from "./wording";

/** What stands behind each entry of the list until the page of a session is built. It asks the server for nothing. */
export function SessionPage(): React.ReactElement {
  return (
    <Page title={WORDING.session}>
      <p>
        {WORDING.sessionNotBuilt} <Link to={NEWEST_SESSIONS}>{WORDING.backToList}</Link>
      </p>
    </Page>
  );
}
