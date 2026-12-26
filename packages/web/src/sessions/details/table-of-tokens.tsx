import { useId } from "react";

import { Formats } from "../../figures";
import { tableStyles } from "../../look";
import { WORDING } from "../wording";
import styles from "./table-of-tokens.module.css";
import { SessionDetails, TokenUsage } from "@claude-lens/contract";

const KINDS: (keyof TokenUsage)[] = [
  "uncachedInput",
  "fiveMinuteCacheWrite",
  "oneHourCacheWrite",
  "cacheRead",
  "output",
];

/** What the table needs from the page. */
export interface TableOfTokensProps {
  /** The session as the server told of it. */
  session: SessionDetails;
  /** Writes the numbers. */
  formats: Formats;
}

/**
 * The tokens of a session by kind: those of all calls, and those of the last call of the main conversation if it has one.
 * Its narrow form is not laid out as a table, for which some browsers take its rows and cells away from a screen reader. The
 * roles are therefore written out, and with them the heading cannot stand in a caption.
 */
export function TableOfTokens({ session, formats }: TableOfTokensProps): React.ReactElement {
  const { context, usage }: SessionDetails = session;
  const headingId: string = useId();

  return (
    <>
      <div className={styles.place}>
        <h2 id={headingId}>{WORDING.tokens}</h2>
        <table role="table" aria-labelledby={headingId} className={`${tableStyles.table} ${styles.table}`}>
          <thead role="rowgroup">
            <tr role="row">
              <th scope="col" role="columnheader">
                {WORDING.kindOfToken}
              </th>
              <th scope="col" role="columnheader">
                {WORDING.allCalls}
              </th>
              {context !== null && (
                <th scope="col" role="columnheader">
                  {WORDING.lastCall}
                </th>
              )}
            </tr>
          </thead>
          <tbody role="rowgroup">
            {KINDS.map((kind: keyof TokenUsage): React.ReactElement => (
              <tr key={kind} role="row">
                <th scope="row" role="rowheader">
                  {WORDING.kindsOfTokens[kind]}
                </th>
                <td role="cell">{formats.count(usage.tokens[kind])}</td>
                {context !== null && <td role="cell">{formats.count(context.tokens[kind])}</td>}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {context !== null && <p className={styles.note}>{WORDING.aboutLastCall}</p>}
    </>
  );
}
