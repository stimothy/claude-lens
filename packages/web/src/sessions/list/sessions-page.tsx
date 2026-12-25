import { useSearchParams } from "react-router";

import { ServerAnswers } from "../../api";
import { Formats } from "../../figures";
import { Page } from "../../frame";
import { LiveUpdates } from "../../live";
import { ReadingNotices } from "../../reading";
import { PLACE_PARAMETER } from "../places";
import { WORDING } from "../wording";
import { ListOfSessions } from "./list-of-sessions";

/** What the page needs from the code that starts the app. */
export interface SessionsPageProps {
  /** Answers which sessions there are. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** The first page: the list of the sessions, a part at a time. Its address says which part, so "Back" leads to it again. */
export function SessionsPage({ server, live, formats }: SessionsPageProps): React.ReactElement {
  const [parameters]: [URLSearchParams, unknown] = useSearchParams();
  const before: string | null = parameters.get(PLACE_PARAMETER);

  return (
    <Page title={WORDING.list}>
      <ReadingNotices server={server} live={live} formats={formats} withFiles />
      {/* The key makes another part of the list begin anew, so that it is asked for also when its answer is held. */}
      <ListOfSessions key={before} before={before} server={server} live={live} formats={formats} />
    </Page>
  );
}
