import { useEffect } from "react";

import { detailsOfSession, ServerAnswers, ShownAnswer, useSessionSeries } from "../../../api";
import { Formats } from "../../../figures";
import { Connection, isCutOff } from "../../../live";
import { AnswerNotices } from "../../answer-notices";
import { WORDING } from "../../wording";
import { callsOverTime } from "./calls-over-time";
import { GrowthCharts } from "./growth-charts";
import styles from "./growth-of-session.module.css";
import { nothingToDraw } from "./nothing-to-draw";
import { SessionDetails, SessionSeries } from "@claude-lens/contract";

// About as many as a wide window has room for. A number that follows the window would ask anew whenever it changes.
const POINTS = 500;

/** What the part of the page about the growth of a session needs. */
export interface GrowthOfSessionProps {
  /** The ID in the address of the page. */
  id: string;
  /** The session as the last good answer told of it. */
  session: SessionDetails;
  /** Why the last request for the session as a whole brought no answer, which the page has said already, or `null`. */
  failureOfSession: Error | null;
  /** Answers what the calls had added up to over time. */
  server: ServerAnswers;
  /** How the page stands to the server. */
  connection: Connection;
  /** Writes the figures and the times. */
  formats: Formats;
}

/**
 * How a session grew, or what is said in the place of that. It has an answer of its own, and it is shown only once the
 * session is known: the charts need to know of its doubts, and a session that comes back is asked for anew by that.
 */
export function GrowthOfSession(props: GrowthOfSessionProps): React.ReactElement {
  const { id, session, failureOfSession, server, connection, formats }: GrowthOfSessionProps = props;
  const { answer, failure, askAgain }: ShownAnswer<SessionSeries | null> = useSessionSeries(server, {
    id,
    points: POINTS,
  });
  const isAwaited: boolean = answer === undefined && failure === null;
  // A session of one call gets a sentence, so space for the charts would only be taken away again.
  const keepsSpace: boolean = isAwaited && session.calls > 1;
  const isNotFound: boolean = answer === null;
  const instead: string | null = answer ? nothingToDraw(answer, formats) : null;
  const hasCharts: boolean = Boolean(answer) && instead === null;
  const olderCharts: string | null = hasCharts ? WORDING.olderCharts : null;
  // What an answer said, such as that there is no call yet, is no longer known when the page may have missed a newer one.
  const stateOfNow: string | null = isNotFound ? WORDING.callsNotFound : instead;
  const stateOfAnswer: string | null = isCutOff(connection) ? olderCharts : stateOfNow;

  // Whether the server still knows the session is said by the session as a whole.
  useEffect((): void => {
    if (isNotFound) {
      server.gate.askAgain(detailsOfSession(id));
    }
  }, [server, id, isNotFound]);

  return (
    <section>
      <h2 className={styles.heading}>{WORDING.overTime}</h2>
      <div className={keepsSpace ? styles.awaited : undefined}>
        <AnswerNotices
          state={stateOf(isAwaited, stateOfAnswer, failureOfSession)}
          failure={failureOfSession === null ? failure : null}
          connection={connection}
          serverFailure={hasCharts ? WORDING.newerChartFailure : WORDING.chartFailure}
          olderAnswer={olderCharts}
          askAgain={askAgain}
        />
        {keepsSpace && (
          <div className={styles.space}>
            <GrowthCharts session={session} calls={null} isOlder={false} formats={formats} />
          </div>
        )}
      </div>
      {answer && hasCharts && (
        <GrowthCharts
          session={session}
          calls={callsOverTime(answer)}
          isOlder={failure !== null || failureOfSession !== null || isCutOff(connection)}
          formats={formats}
        />
      )}
    </section>
  );
}

// The notice at the top speaks for the whole page when the session itself could not be loaded.
function stateOf(isAwaited: boolean, stateOfAnswer: string | null, failureOfSession: Error | null): string | null {
  if (isAwaited) {
    return WORDING.loadingChart;
  }

  return failureOfSession === null ? stateOfAnswer : null;
}
