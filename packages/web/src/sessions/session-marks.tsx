import { RefObject, useId } from "react";

import { usePopoverClosedElsewhere } from "../look";
import styles from "./session-marks.module.css";
import { WORDING } from "./wording";
import { RunningState } from "@claude-lens/contract";

/** What the mark of a running session needs. */
export interface RunningMarkProps {
  /** Whether the session runs, as far as the page still knows. */
  running: RunningState;
}

/** Says that a session runs or that nobody knows. Nothing shows for one that does not run. */
export function RunningMark({ running }: RunningMarkProps): React.ReactElement | null {
  switch (running) {
    case "running":
      return <span className={`${styles.mark} ${styles.running}`}>{WORDING.running}</span>;
    case "unknown":
      return <span className={`${styles.mark} ${styles.perhapsRunning}`}>{WORDING.perhapsRunning}</span>;
    case "notRunning":
      return null;
  }
}

/**
 * Says in a word that rows of a session are missing. It is a button that shows the explanation, because a finger cannot point
 * at a word and the keyboard cannot either. The explanation closes with Escape, and when the user presses
 * or moves the focus elsewhere.
 */
export function IncompleteMark(): React.ReactElement {
  const id: string = useId();
  const explanation: RefObject<HTMLDivElement | null> = usePopoverClosedElsewhere();

  return (
    <>
      <button type="button" className={styles.explained} popoverTarget={id}>
        <span className={`${styles.mark} ${styles.incomplete}`}>{WORDING.incompleteMark}</span>
      </button>
      <div ref={explanation} id={id} popover="auto" className={styles.explanation}>
        {WORDING.incomplete}
      </div>
    </>
  );
}
