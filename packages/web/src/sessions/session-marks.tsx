import { FocusEvent, RefObject, useId, useRef } from "react";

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
 * at a word and the keyboard cannot either. The browser closes the explanation with Escape and when the user presses
 * elsewhere. It also closes when the focus moves elsewhere, because it could then cover what has the focus.
 */
export function IncompleteMark(): React.ReactElement {
  const id: string = useId();
  const explanation: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);
  // Nothing gets the focus when only the window loses it, and the explanation then stays.
  function closeWhenLeft({ currentTarget, relatedTarget }: FocusEvent): void {
    if (relatedTarget !== null && !currentTarget.contains(relatedTarget)) {
      explanation.current?.hidePopover();
    }
  }

  return (
    <span onBlur={closeWhenLeft}>
      <button type="button" className={styles.explained} popoverTarget={id}>
        <span className={`${styles.mark} ${styles.incomplete}`}>{WORDING.incompleteMark}</span>
      </button>
      {/* It can take the focus, so that a press on its text, such as to copy it, does not count as one elsewhere. */}
      <div ref={explanation} id={id} popover="auto" tabIndex={-1} className={styles.explanation}>
        {WORDING.incomplete}
      </div>
    </span>
  );
}
