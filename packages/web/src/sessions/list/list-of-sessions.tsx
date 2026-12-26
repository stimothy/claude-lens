import { Link } from "react-router";

import { ServerAnswers, ShownAnswer, useSessionList } from "../../api";
import { Formats } from "../../figures";
import { Connection, LiveUpdates, useConnection } from "../../live";
import { AnswerNotices } from "../answer-notices";
import { addressOfOlderSessions, NEWEST_SESSIONS } from "../places";
import { runningNow } from "../running-now";
import { MeaningOfFigures } from "../session-facts";
import { WORDING } from "../wording";
import styles from "./list-of-sessions.module.css";
import { SessionEntry } from "./session-entry";
import { SessionList, SessionSummary } from "@claude-lens/contract";

const SESSIONS_AT_ONCE = 50;

/** What the list needs from its page. */
export interface ListOfSessionsProps {
  /** The place that the list begins after, or `null` for the newest sessions. */
  before: string | null;
  /** Answers which sessions there are. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** One part of the list of sessions, with what the page says while it has none or cannot get a newer one. */
export function ListOfSessions({ before, server, live, formats }: ListOfSessionsProps): React.ReactElement {
  const { answer, failure, askAgain }: ShownAnswer<SessionList> = useSessionList(server, {
    before,
    limit: SESSIONS_AT_ONCE,
  });
  const connection: Connection = useConnection(live);

  return (
    <>
      <AnswerNotices
        state={stateOf(answer, before)}
        failure={failure}
        connection={connection}
        serverFailure={WORDING.serverFailure}
        askAgain={askAgain}
      />
      {answer !== undefined && answer.sessions.length > 0 && (
        <>
          <MeaningOfFigures />
          <ul className={styles.list}>
            {answer.sessions.map((session: SessionSummary): React.ReactElement => (
              <SessionEntry
                key={session.id}
                session={session}
                running={runningNow(session, failure, connection)}
                formats={formats}
              />
            ))}
          </ul>
        </>
      )}
      {answer !== undefined && (before !== null || answer.next !== null) && (
        <nav aria-label={WORDING.partsOfTheList} className={styles.parts}>
          {before !== null && <Link to={NEWEST_SESSIONS}>{WORDING.newestSessions}</Link>}
          {answer.next !== null && <Link to={addressOfOlderSessions(answer.next)}>{WORDING.olderSessions}</Link>}
        </nav>
      )}
    </>
  );
}

function stateOf(answer: SessionList | undefined, before: string | null): string | null {
  if (answer === undefined) {
    return WORDING.loading;
  }
  if (answer.sessions.length > 0) {
    return null;
  }

  return before === null ? WORDING.noSessions : WORDING.noOlderSessions;
}
