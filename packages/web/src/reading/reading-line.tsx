import { ServerAnswers, useReadingState } from "../api";
import { Connection, LiveUpdates, useConnection } from "../live";
import styles from "./reading-line.module.css";
import { ReadingStanding, standingOf } from "./standing-of-reading";
import { WORDING } from "./wording";

/** What the line needs from the code that starts the app. */
export interface ReadingLineProps {
  /** Answers how the reading goes. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
}

/**
 * Says in a few words how the reading goes, always and on every page, also when all is well. What there is to explain stands
 * in the notices of the page. A screen reader is told of it there, and so it is not told of this line.
 */
export function ReadingLine({ server, live }: ReadingLineProps): React.ReactElement {
  const connection: Connection = useConnection(live);
  // A mistake in the app only leaves the reading unknown here. Outside the page, it would take the whole app away.
  const standing: ReadingStanding = standingOf(useReadingState(server), connection);

  return <span className={standing === "following" ? styles.upToDate : styles.other}>{WORDING.inShort[standing]}</span>;
}
