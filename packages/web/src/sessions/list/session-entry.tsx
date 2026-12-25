import { Link } from "react-router";

import { Formats } from "../../figures";
import { addressOfSession } from "../places";
import { Doubts, Fact, Facts, Moment, RunningMark, TextFact } from "../session-facts";
import { biteOf, costOf, doubtsOf, modelsOf, projectOf, titleOf } from "../session-figures";
import { WORDING } from "../wording";
import styles from "./list-of-sessions.module.css";
import { RunningState, SessionSummary } from "@claude-lens/contract";

/** What an entry needs from the list. */
export interface SessionEntryProps {
  /** The session as the server told of it. */
  session: SessionSummary;
  /** Whether it runs, as far as the page still knows. */
  running: RunningState;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** One session in the list. This is the one place that decides on what an entry shows and in which order. */
export function SessionEntry({ session, running, formats }: SessionEntryProps): React.ReactElement {
  return (
    <li className={styles.entry}>
      <div className={styles.head}>
        <Link to={addressOfSession(session.id)} className={styles.title}>
          {titleOf(session)}
        </Link>
        <RunningMark running={running} />
      </div>
      <p className={styles.project}>{projectOf(session)}</p>
      <Facts>
        <Fact name={WORDING.cost}>{costOf(session, formats)}</Fact>
        <Fact name={WORDING.bite}>{biteOf(session, formats)}</Fact>
        <TextFact name={WORDING.models}>{modelsOf(session)}</TextFact>
        <Fact name={WORDING.started}>
          <Moment moment={session.startedAt} formats={formats} />
        </Fact>
        <Fact name={WORDING.lastActive}>
          <Moment moment={session.lastActiveAt} formats={formats} />
        </Fact>
      </Facts>
      <Doubts doubts={doubtsOf(session, formats)} />
    </li>
  );
}
