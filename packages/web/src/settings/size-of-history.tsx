import { Formats } from "../figures";
import { Panel } from "../look";
import styles from "./size-of-history.module.css";
import { WORDING } from "./wording";
import { HistorySize } from "@claude-lens/contract";

/** What this part needs from the page. */
export interface SizeOfHistoryProps {
  /** How large the files are. */
  history: HistorySize;
  /** Writes the sizes. */
  formats: Formats;
}

/** Says how large the history is and in which folder it lies. */
export function SizeOfHistory({ history, formats }: SizeOfHistoryProps): React.ReactElement {
  const size: number | null = sizeOf(history);

  return (
    <Panel title={WORDING.history} beside={<span>{WORDING.onlyShown}</span>}>
      <dl className={styles.facts}>
        <dt>{WORDING.size}</dt>
        <dd>{size === null ? WORDING.notKnown : formats.fileSize(size)}</dd>
        <dt>{WORDING.place}</dt>
        <dd>{WORDING.placeOfHistory}</dd>
      </dl>
    </Panel>
  );
}

// The write-ahead log belongs to the history as much as the database does. Named apart, it could be taken for a log to delete.
function sizeOf({ databaseInBytes, logInBytes }: HistorySize): number | null {
  return databaseInBytes === null || logInBytes === null ? null : databaseInBytes + logInBytes;
}
