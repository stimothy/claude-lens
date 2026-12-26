import { Link, Location, useLocation } from "react-router";

import {
  HistoryUnavailableError,
  NoAnswerError,
  ServerFailureError,
  UnexpectedAnswerError,
  UnknownPlaceError,
} from "../api";
import { Connection, isCutOff } from "../live";
import { Button, NoticeBox } from "../look";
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
  /** Says after any failure what of an older answer is still shown. It is `null` or left out when that needs no word. */
  olderAnswer?: string | null;
  /** Asks the server once more. */
  askAgain: () => void;
}

interface FailureNoticeProps {
  failure: Error;
  serverFailure: string;
  olderAnswer: string | null;
  askAgain: () => void;
}

/**
 * Says what the page waits for, or why it has no newer answer and what the user can do about it.
 *
 * @throws The failure itself if it is none of the server, so that the page for errors shows and the console holds it.
 */
export function AnswerNotices(props: AnswerNoticesProps): React.ReactElement {
  const { failure, serverFailure, olderAnswer = null, askAgain }: AnswerNoticesProps = props;

  return (
    <>
      <div role="status" className={styles.state}>
        {stateToSay(props)}
      </div>
      {failure !== null && !(failure instanceof NoAnswerError) && (
        <FailureNotice failure={failure} serverFailure={serverFailure} olderAnswer={olderAnswer} askAgain={askAgain} />
      )}
    </>
  );
}

// What an older answer said, such as that there are no sessions yet, is no longer known after a failure.
function stateToSay({ state, failure, connection, olderAnswer = null }: AnswerNoticesProps): string | null {
  if (failure === null) {
    return state;
  }
  if (!(failure instanceof NoAnswerError)) {
    return null;
  }

  // The notice in the header says it already when the page is cut off as a whole.
  return isCutOff(connection) ? olderAnswer : withOlderAnswer(WORDING.noAnswer, olderAnswer);
}

function withOlderAnswer(text: string, olderAnswer: string | null): string {
  return olderAnswer === null ? text : `${text} ${olderAnswer}`;
}

function FailureNotice({ failure, serverFailure, olderAnswer, askAgain }: FailureNoticeProps): React.ReactElement {
  const location: Location = useLocation();

  if (failure instanceof HistoryUnavailableError) {
    return <NoticeBox text={withOlderAnswer(WORDING.historyUnavailable, olderAnswer)} />;
  }
  if (failure instanceof ServerFailureError) {
    return (
      <NoticeBox text={withOlderAnswer(serverFailure, olderAnswer)}>
        <Button onClick={askAgain}>{WORDING.tryAgain}</Button>
      </NoticeBox>
    );
  }
  if (failure instanceof UnknownPlaceError) {
    return (
      <NoticeBox text={WORDING.unknownPlace}>
        <Link to={NEWEST_SESSIONS}>{WORDING.newestSessions}</Link>
      </NoticeBox>
    );
  }
  if (failure instanceof UnexpectedAnswerError) {
    return (
      <NoticeBox text={withOlderAnswer(WORDING.unexpectedAnswer, olderAnswer)}>
        <Link to={location} reloadDocument>
          {WORDING.loadAnew}
        </Link>
      </NoticeBox>
    );
  }

  throw failure;
}
