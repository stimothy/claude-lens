import { DollarTotal, Formats } from "../../../figures";
import { WORDING } from "../../wording";
import { CallsOverTime } from "./calls-over-time";
import { doubtsOfTotal, GrowingFigure } from "./doubts-over-time";
import { RowOverTime, rowsOverTime } from "./rows-over-time";
import styles from "./table-over-time.module.css";
import { SessionDetails } from "@claude-lens/contract";

/** What the table needs from the charts. */
export interface TableOverTimeProps {
  /** The session as a whole, which knows of doubts that no single call shows. */
  session: SessionDetails;
  /** What the calls had added up to over time, or `null` for the line alone that unfolds the table. */
  calls: CallsOverTime | null;
  /** Writes the figures and the times. */
  formats: Formats;
}

/**
 * The figures of the charts in words, for whoever cannot see them or wants to know them exactly. It begins folded. Its narrow
 * form is not laid out as a table, for which some browsers take its rows and cells away from a screen reader. The roles are
 * therefore written out.
 */
export function TableOverTime({ session, calls, formats }: TableOverTimeProps): React.ReactElement {
  const rows: RowOverTime[] = calls === null ? [] : rowsOverTime(calls, formats);
  const costs: string[] = formats.dollarsInColumn(
    rows.map((row: RowOverTime): DollarTotal => ({
      amount: row.costInDollars,
      isLeast: isLeastTotal("costInDollars", session, row),
    })),
  );

  return (
    <details className={styles.place}>
      <summary>{WORDING.sameAsTable}</summary>
      {calls !== null && (
        <table role="table" className={styles.table}>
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
            {rows.map((row: RowOverTime, index: number): React.ReactElement => (
              <tr key={row.until} role="row">
                <th scope="row" role="rowheader">
                  {row.until}
                </th>
                <td role="cell">{formats.count(row.calls)}</td>
                <td role="cell">
                  {isLeastTotal("bite", session, row)
                    ? WORDING.atLeast(formats.shortRoundedDown(row.bite))
                    : formats.short(row.bite)}
                </td>
                <td role="cell">
                  {isLeastTotal("costInDollars", session, row) ? WORDING.atLeast(costs[index] ?? "") : costs[index]}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

function isLeastTotal(figure: GrowingFigure, session: SessionDetails, { isUnsure }: RowOverTime): boolean {
  return doubtsOfTotal(figure, session, isUnsure).length > 0;
}
