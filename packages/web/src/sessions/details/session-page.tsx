import { Params, useParams } from "react-router";

import { ServerAnswers } from "../../api";
import { Formats } from "../../figures";
import { LiveUpdates } from "../../live";
import { DetailsOfSession } from "./details-of-session";

/** What the page needs from the code that starts the app. */
export interface SessionPageProps {
  /** Answers what is known of the session. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** The page of one session, which its address names. */
export function SessionPage({ server, live, formats }: SessionPageProps): React.ReactElement {
  // The address of this page always holds an ID, which the type of the router cannot say.
  const { id = "" }: Readonly<Params<"id">> = useParams<"id">();

  // The key makes another session begin anew, so that it is asked for also when its answer is held.
  return <DetailsOfSession key={id} id={id} server={server} live={live} formats={formats} />;
}
