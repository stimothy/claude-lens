import { Formats } from "../../../figures";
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

/** The figures of the charts in words, for whoever cannot see them or wants to know them exactly. It begins folded. */
export function TableOverTime({ session, calls, formats }: TableOverTimeProps): React.ReactElement {
  return (
    <details>
      <summary>{WORDING.sameAsTable}</summary>
      {calls !== null && (
        <table className={styles.table}>
          <thead>
            <tr>
              <th scope="col">{WORDING.until}</th>
              <th scope="col">{WORDING.callsInBetween}</th>
              <th scope="col">{WORDING.soFar.bite}</th>
              <th scope="col">{WORDING.soFar.costInDollars}</th>
            </tr>
          </thead>
          <tbody>
            {rowsOverTime(calls, formats).map((row: RowOverTime): React.ReactElement => (
              <tr key={row.until}>
                <th scope="row">{row.until}</th>
                <td>{formats.count(row.calls)}</td>
                <td>{amountOf("bite", session, row, formats)}</td>
                <td>{amountOf("costInDollars", session, row, formats)}</td>
              </tr>
            ))}
          </tbody>
        </table>
      )}
    </details>
  );
}

/** Writes a total with as many digits as the axis of its chart, so that the rows can be told apart like the lines there. */
function amountOf(figure: GrowingFigure, session: SessionDetails, row: RowOverTime, formats: Formats): string {
  const isLeast: boolean = doubtsOfTotal(figure, session, row.isUnsure).length > 0;
  const total: number = row[figure];
  if (figure === "bite") {
    return isLeast ? WORDING.atLeast(formats.shortRoundedDown(total)) : formats.short(total);
  }

  return isLeast ? WORDING.atLeast(formats.shortDollarsRoundedDown(total)) : formats.shortDollars(total);
}
