import { WORDING } from "../wording";
import styles from "./color-sample.module.css";

/** The colors that mean something, as the page shows them now: those of the states and links, and the lines of the charts. */
export function ColorSample(): React.ReactElement {
  return (
    <div>
      <p className={styles.title}>{WORDING.sample}</p>
      <div className={styles.sample}>
        <span className={styles.success}>{WORDING.running}</span>
        <span className={styles.warning}>{WORDING.warning}</span>
        <span className={styles.error}>{WORDING.error}</span>
        <span className={styles.link}>{WORDING.link}</span>
        <span className={styles.charts}>
          {WORDING.chartLines}
          <span aria-hidden="true" className={styles.lines}>
            <i />
            <i />
            <i />
            <i />
            <i />
          </span>
        </span>
      </div>
    </div>
  );
}
