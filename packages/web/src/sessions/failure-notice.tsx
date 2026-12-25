import { Link, Location, useLocation } from "react-router";

import { HistoryUnavailableError, ServerFailureError, UnexpectedAnswerError, UnknownPlaceError } from "../api";
import styles from "./list-of-sessions.module.css";
import { NEWEST_SESSIONS } from "./places";
import { WORDING } from "./wording";

/** What the notice needs from the list. */
export interface FailureNoticeProps {
  /** Why the server gave no list. */
  failure: Error;
  /** Asks the server once more. */
  askAgain: () => void;
}

interface NoticeProps {
  text: string;
  children?: React.ReactNode;
}

/**
 * Says why there is no newer list and offers what the user can do about it.
 *
 * @throws The failure itself if it is none of the server, so that the page for errors shows and the console holds it.
 */
export function FailureNotice({ failure, askAgain }: FailureNoticeProps): React.ReactElement {
  const location: Location = useLocation();

  if (failure instanceof HistoryUnavailableError) {
    return <Notice text={WORDING.historyUnavailable} />;
  }
  if (failure instanceof ServerFailureError) {
    return (
      <Notice text={WORDING.serverFailure}>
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
