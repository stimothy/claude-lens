import { Link } from "react-router";

import { NoAnswerError, ServerAnswers, ShownAnswer, useSessionList } from "../api";
import { Formats } from "../figures";
import { FailureNotice } from "./failure-notice";
import styles from "./list-of-sessions.module.css";
import { addressOfOlderSessions, NEWEST_SESSIONS } from "./places";
import { SessionEntry } from "./session-entry";
import { WORDING } from "./wording";
import { SessionList, SessionSummary } from "@claude-lens/contract";

const SESSIONS_AT_ONCE = 50;

/** What the list needs from its page. */
export interface ListOfSessionsProps {
  /** The place that the list begins after, or `null` for the newest sessions. */
  before: string | null;
  /** Answers which sessions there are. */
  server: ServerAnswers;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** One part of the list of sessions, with what the page says while it has none or cannot get a newer one. */
export function ListOfSessions({ before, server, formats }: ListOfSessionsProps): React.ReactElement {
  const { answer, failure, askAgain }: ShownAnswer<SessionList> = useSessionList(server, {
    before,
    limit: SESSIONS_AT_ONCE,
  });
  const hasNoAnswer: boolean = failure instanceof NoAnswerError;

  return (
    <>
      <div role="status" className={styles.state}>
        {hasNoAnswer ? WORDING.noAnswer : stateOf(answer, failure, before)}
      </div>
      {failure !== null && !hasNoAnswer && <FailureNotice failure={failure} askAgain={askAgain} />}
      {answer !== undefined && answer.sessions.length > 0 && (
        <ul className={styles.list}>
          {answer.sessions.map((session: SessionSummary): React.ReactElement => (
            <SessionEntry
              key={session.id}
              session={session}
              // Without an answer, what an older one said of this moment is no longer known.
              running={hasNoAnswer ? "unknown" : session.running}
              formats={formats}
            />
          ))}
        </ul>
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

function stateOf(answer: SessionList | undefined, failure: Error | null, before: string | null): string | null {
  if (answer === undefined) {
    return failure === null ? WORDING.loading : null;
  }
  if (answer.sessions.length > 0) {
    return null;
  }

  return before === null ? WORDING.noSessions : WORDING.noOlderSessions;
}
