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
  function sizeOf(bytes: number | null): string {
    return bytes === null ? WORDING.notKnown : formats.fileSize(bytes);
  }

  return (
    <Panel title={WORDING.history} beside={<span>{WORDING.onlyShown}</span>}>
      <dl className={styles.facts}>
        <dt>{WORDING.database}</dt>
        <dd>{sizeOf(history.databaseInBytes)}</dd>
        <dt>{WORDING.log}</dt>
        <dd>{sizeOf(history.logInBytes)}</dd>
        <dt>{WORDING.place}</dt>
        <dd>{WORDING.placeOfHistory}</dd>
      </dl>
    </Panel>
  );
}
