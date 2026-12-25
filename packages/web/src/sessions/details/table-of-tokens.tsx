import { Formats } from "../../figures";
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

/** The tokens of a session by kind: those of all calls, and those of the last call of the main conversation if it has one. */
export function TableOfTokens({ session, formats }: TableOfTokensProps): React.ReactElement {
  const { context, usage }: SessionDetails = session;

  return (
    <>
      <table className={styles.table}>
        <caption>
          <h2>{WORDING.tokens}</h2>
        </caption>
        <thead>
          <tr>
            <th scope="col">{WORDING.kindOfToken}</th>
            <th scope="col">{WORDING.allCalls}</th>
            {context !== null && <th scope="col">{WORDING.lastCall}</th>}
          </tr>
        </thead>
        <tbody>
          {KINDS.map((kind: keyof TokenUsage): React.ReactElement => (
            <tr key={kind}>
              <th scope="row">{WORDING.kindsOfTokens[kind]}</th>
              <td>{formats.count(usage.tokens[kind])}</td>
              {context !== null && <td>{formats.count(context.tokens[kind])}</td>}
            </tr>
          ))}
        </tbody>
      </table>
      {context !== null && <p className={styles.note}>{WORDING.aboutLastCall}</p>}
    </>
  );
}
