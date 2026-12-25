import { Link, Location, useLocation } from "react-router";

import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "../api";
import { Connection, isCutOff } from "../live";
import styles from "./answer-notices.module.css";
import { NEWEST_SESSIONS } from "./places";
import { WORDING } from "./wording";

/** What the notices need from what shows the answer. */
export interface AnswerNoticesProps {
  /** What the page says of its answer, or `null` when the answer speaks for itself. After a failure it is not said. */
  state: string | null;
  /** Why the last request brought no answer, or `null` if it did. */
  failure: Error | null;
  /** How the page stands to the server. */
  connection: Connection;
  /** Says that the server failed at what was asked for. */
  serverFailure: string;
  /** Asks the server once more. */
  askAgain: () => void;
}

interface FailureNoticeProps {
  failure: Error;
  serverFailure: string;
  askAgain: () => void;
}

interface NoticeProps {
  text: string;
  children?: React.ReactNode;
}

/**
 * Says what the page waits for, or why it has no newer answer and what the user can do about it.
 *
 * @throws The failure itself if it is none of the server, so that the page for errors shows and the console holds it.
 */
export function AnswerNotices(props: AnswerNoticesProps): React.ReactElement {
  const { failure, serverFailure, askAgain }: AnswerNoticesProps = props;

  return (
    <>
      <div role="status" className={styles.state}>
        {stateToSay(props)}
      </div>
      {failure !== null && !(failure instanceof NoAnswerError) && (
        <FailureNotice failure={failure} serverFailure={serverFailure} askAgain={askAgain} />
      )}
    </>
  );
}

// What an older answer said, such as that there are no sessions yet, is no longer known after a failure.
function stateToSay({ state, failure, connection }: AnswerNoticesProps): string | null {
  if (failure === null) {
    return state;
  }

  // The notice above every page says it already when the page is cut off as a whole.
  return failure instanceof NoAnswerError && !isCutOff(connection) ? WORDING.noAnswer : null;
}

function FailureNotice({ failure, serverFailure, askAgain }: FailureNoticeProps): React.ReactElement {
  const location: Location = useLocation();

  if (failure instanceof HistoryUnavailableError) {
    return <Notice text={WORDING.historyUnavailable} />;
  }
  if (failure instanceof ServerFailureError) {
    return (
      <Notice text={serverFailure}>
        <button type="button" className={styles.button} onClick={askAgain}>
          {WORDING.tryAgain}
        </button>
      </Notice>
    );
  }
  if (failure instanceof UnknownPlaceError) {
    return (
      <Notice text={WORDING.unknownPlace}>
        <Link to={NEWEST_SESSIONS}>{WORDING.newestSessions}</Link>
      </Notice>
    );
  }
  if (failure instanceof UnexpectedAnswerError) {
    return (
      <Notice text={WORDING.unexpectedAnswer}>
        <Link to={location} reloadDocument>
          {WORDING.loadAnew}
        </Link>
      </Notice>
    );
  }

  throw failure;
}

function Notice({ text, children }: NoticeProps): React.ReactElement {
  return (
    <div role="alert" className={styles.notice}>
      <p>{text}</p>
      {children}
    </div>
  );
}
