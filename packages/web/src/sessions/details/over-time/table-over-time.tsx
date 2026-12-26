import { ToggleEvent, useState } from "react";

import { Formats, KnownTotal } from "../../../figures";
import { tableStyles } from "../../../look";
import { GrowingFigure } from "../../session-figures";
import { WORDING } from "../../wording";
import { CallsOverTime, MOST_STRETCHES, TotalsAt } from "./calls-over-time";
import { doubtsOfTotal } from "./doubts-over-time";
import styles from "./table-over-time.module.css";
import { SessionDetails } from "@claude-lens/contract";

/** What the table needs from the charts. */
export interface TableOverTimeProps {
  /** The session as a whole, which knows of doubts that no single call shows. */
  session: SessionDetails;
  /** What the calls had added up to over time, or `null` to lay out the line alone that unfolds the table. */
  calls: CallsOverTime | null;
  /** Writes the figures and the times. */
  formats: Formats;
}

interface UnfoldedTableProps {
  session: SessionDetails;
  rows: TotalsAt[];
  formats: Formats;
}

/**
 * The figures of the charts in words, for whoever cannot see them or wants to know them exactly. It has a row for every
 * stretch of time that the server tells of, and the line that unfolds it says how many these are. It begins folded, and its
 * rows are made only once it is unfolded, because a session that is watched can have hundreds of them anew at every event.
 */
export function TableOverTime({ session, calls, formats }: TableOverTimeProps): React.ReactElement {
  const [isUnfolded, setIsUnfolded]: [boolean, (isUnfolded: boolean) => void] = useState(false);
  // The first of the totals is that of the start, which no call belongs to.
  const rows: TotalsAt[] | null = calls === null ? null : calls.totals.slice(1);

  return (
    <details
      className={styles.place}
      onToggle={({ currentTarget }: ToggleEvent<HTMLDetailsElement>): void => setIsUnfolded(currentTarget.open)}
    >
      <summary>{WORDING.sameAsTable(formats.count(rows?.length ?? mostRowsOf(session)))}</summary>
      {rows !== null && isUnfolded && <UnfoldedTable session={session} rows={rows} formats={formats} />}
    </details>
  );
}

// Until the calls are there, the line is only laid out and not seen. With the most rows that the calls can lead to, it is as
// long as the one that takes its place can be. With a large text that decides on how many lines it takes.
function mostRowsOf({ calls }: SessionDetails): number {
  return Math.min(calls, MOST_STRETCHES);
}

// Its narrow form is not laid out as a table, for which some browsers take its rows and cells away from a screen reader. The
// roles are therefore written out.
function UnfoldedTable({ session, rows, formats }: UnfoldedTableProps): React.ReactElement {
  const times: string[] = formats.times(rows.map(({ time }: TotalsAt): number => time));
  const textsOf = (figure: GrowingFigure, writeColumn: (totals: KnownTotal[]) => string[]): string[] => {
    const totals: KnownTotal[] = rows.map((row: TotalsAt): KnownTotal => ({
      amount: row[figure],
      isLeast: doubtsOfTotal(figure, session, row).length > 0,
    }));

    return writeColumn(totals).map((text: string, index: number): string =>
      totals[index]?.isLeast ? WORDING.atLeast(text) : text,
    );
  };
  const bites: string[] = textsOf("bite", (totals: KnownTotal[]): string[] => formats.countsInColumn(totals));
  const costs: string[] = textsOf("costInDollars", (totals: KnownTotal[]): string[] => formats.dollarsInColumn(totals));

  return (
    <table role="table" aria-label={WORDING.overTime} className={`${tableStyles.table} ${styles.table}`}>
      <thead role="rowgroup">
        <tr role="row">
          {[WORDING.until, WORDING.callsInBetween, WORDING.soFar.bite, WORDING.soFar.costInDollars].map(
            (head: string): React.ReactElement => (
              <th key={head} scope="col" role="columnheader">
                {head}
              </th>
            ),
          )}
        </tr>
      </thead>
      <tbody role="rowgroup">
        {rows.map((row: TotalsAt, index: number): React.ReactElement => (
          // No two of them count as many calls, but two can end at the same moment.
          <tr key={row.callsSoFar} role="row">
            <th scope="row" role="rowheader">
              {times[index]}
            </th>
            <td role="cell">{formats.count(row.calls)}</td>
            <td role="cell">{bites[index]}</td>
            <td role="cell">{costs[index]}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}
