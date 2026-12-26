import { seriesOfSession, ServerAnswers, ShownAnswer, useSessionDetails } from "../../api";
import { Formats, MeaningLink } from "../../figures";
import { Page } from "../../frame";
import { Connection, LiveUpdates, useConnection } from "../../live";
import { Panel } from "../../look";
import { ReadingNotices } from "../../reading";
import { AnswerNotices } from "../answer-notices";
import { runningNow } from "../running-now";
import { titleOf } from "../session-figures";
import { RunningMark } from "../session-marks";
import { shortIdOf, WORDING } from "../wording";
import styles from "./details-of-session.module.css";
import { FactsOfSession } from "./facts-of-session";
import { GrowthOfSession } from "./over-time/growth-of-session";
import { TableOfTokens } from "./table-of-tokens";
import { SessionDetails } from "@claude-lens/contract";

/** What one session needs from its page. */
export interface DetailsOfSessionProps {
  /** The ID that Claude Code gave the session. */
  id: string;
  /** Answers what is known of the session. */
  server: ServerAnswers;
  /** Knows how the page stands to the server. */
  live: LiveUpdates;
  /** Writes the figures and the times. */
  formats: Formats;
}

/** Everything about one session, with what the page says while it has no answer or cannot get a newer one. */
export function DetailsOfSession({ id, server, live, formats }: DetailsOfSessionProps): React.ReactElement {
  const { answer, failure, askAgain }: ShownAnswer<SessionDetails | null> = useSessionDetails(server, id);
  const connection: Connection = useConnection(live);
  // The notice at the top speaks for both answers when both requests have failed.
  const askForAllAgain = (): void => {
    askAgain();
    server.gate.askAgain(seriesOfSession(id));
  };

  return (
    // A browser keeps the names of its tabs in its history and may copy that elsewhere, so the title stays in the page.
    <Page
      title={answer ? titleOf(answer) : WORDING.session}
      tabName={shortIdOf(id)}
      beside={answer && <RunningMark running={runningNow(answer, failure, connection)} />}
    >
      <ReadingNotices server={server} live={live} formats={formats} withFiles={false} />
      <AnswerNotices
        state={stateOf(answer)}
        failure={failure}
        connection={connection}
        serverFailure={WORDING.sessionFailure}
        askAgain={askForAllAgain}
      />
      {answer && (
        <div className={styles.place}>
          <div className={styles.parts}>
            <Panel title={WORDING.facts} beside={<MeaningLink />}>
              <FactsOfSession session={answer} formats={formats} />
            </Panel>
            <div>
              <Panel title={WORDING.overTime}>
                <GrowthOfSession
                  id={id}
                  session={answer}
                  failureOfSession={failure}
                  server={server}
                  connection={connection}
                  formats={formats}
                />
              </Panel>
              <Panel title={WORDING.tokens}>
                <TableOfTokens session={answer} formats={formats} />
              </Panel>
            </div>
          </div>
        </div>
      )}
    </Page>
  );
}

function stateOf(answer: SessionDetails | null | undefined): string | null {
  if (answer === undefined) {
    return WORDING.loadingSession;
  }

  return answer === null ? WORDING.unknownSession : null;
}
