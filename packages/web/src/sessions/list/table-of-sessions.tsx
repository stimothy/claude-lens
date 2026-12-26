import { Link } from "react-router";

import { Formats } from "../../figures";
import { tableStyles } from "../../look";
import { addressOfSession, hasOwnAddress } from "../places";
import { Figure, Moment } from "../session-facts";
import { biteOf, costOf, modelsOf, projectOf, titleOf } from "../session-figures";
import { IncompleteMark, RunningMark } from "../session-marks";
import { WORDING } from "../wording";
import styles from "./table-of-sessions.module.css";
import { RunningState, SessionSummary } from "@claude-lens/contract";

const HEADS: string[] = [
  WORDING.session,
  WORDING.models,
  WORDING.cost,
  WORDING.bite,
  WORDING.started,
  WORDING.lastActive,
];

/** What the table needs from the list. */
export interface TableOfSessionsProps {
  /** The sessions as the server told of them, one in a row. */
  sessions: SessionSummary[];
  /** Tells of a session whether it runs, as far as the page still knows. */
  runningNow: (session: SessionSummary) => RunningState;
  /** Writes the figures and the times. */
  formats: Formats;
}

interface RowOfSessionProps {
  session: SessionSummary;
  running: RunningState;
  formats: Formats;
}

/**
 * The sessions below each other, so that their figures can be compared. In a narrow place each row becomes a block, in which
 * every figure stands beside its name. That form is not laid out as a table, for which some browsers take its rows and cells
 * away from a screen reader. The roles are therefore written out.
 */
export function TableOfSessions({ sessions, runningNow, formats }: TableOfSessionsProps): React.ReactElement {
  return (
    <div className={styles.place}>
      <table role="table" aria-label={WORDING.list} className={`${tableStyles.table} ${styles.table}`}>
        <thead role="rowgroup">
          <tr role="row">
            {HEADS.map((head: string): React.ReactElement => (
              <th key={head} scope="col" role="columnheader">
                {head}
              </th>
            ))}
          </tr>
        </thead>
        <tbody role="rowgroup">
          {sessions.map((session: SessionSummary): React.ReactElement => (
            <RowOfSession key={session.id} session={session} running={runningNow(session)} formats={formats} />
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** One session. This is the one place that decides on what the list shows of it. Its cells follow the order of the heads. */
function RowOfSession({ session, running, formats }: RowOfSessionProps): React.ReactElement {
  return (
    <tr role="row">
      <th scope="row" role="rowheader">
        <div className={styles.session}>
          <div className={styles.head}>
            {hasOwnAddress(session.id) ? (
              <Link to={addressOfSession(session.id)}>{titleOf(session)}</Link>
            ) : (
              <span className={styles.name}>{titleOf(session)}</span>
            )}
            <RunningMark running={running} />
            {session.isIncomplete && <IncompleteMark />}
          </div>
          <div className={styles.project}>{projectOf(session)}</div>
        </div>
      </th>
      {/* The narrow form shows no name before the models, so the text has to say by itself what there is none of. */}
      <td role="cell" className={styles.models}>
        <div>{session.models.length === 0 ? WORDING.noModelYet : modelsOf(session)}</div>
      </td>
      {/* The narrow form shows the name before the figure, where the heads of the columns are gone. */}
      <td role="cell" data-name={WORDING.cost} className={styles.figure}>
        <span>
          <Figure figure={costOf(session, formats)} />
        </span>
      </td>
      <td role="cell" data-name={WORDING.bite} className={styles.figure}>
        <span>
          <Figure figure={biteOf(session, formats)} />
        </span>
      </td>
      <td role="cell" data-name={WORDING.started} className={styles.moment}>
        <Moment moment={session.startedAt} formats={formats} />
      </td>
      <td role="cell" data-name={WORDING.lastActive} className={styles.moment}>
        <Moment moment={session.lastActiveAt} formats={formats} />
      </td>
    </tr>
  );
}
