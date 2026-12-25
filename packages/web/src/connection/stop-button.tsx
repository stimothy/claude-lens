import { RefObject, useId, useRef } from "react";

import { NoAnswerError, ServerAnswers, StopWish, useStop } from "../api";
import { LiveUpdates } from "../live";
import styles from "./connection.module.css";
import { WORDING } from "./wording";

/** What the button needs from the code that starts the app. */
export interface StopButtonProps {
  /** Asks the server to stop. */
  server: ServerAnswers;
  /** Tells the other pages of the browser. */
  live: LiveUpdates;
}

/** Stops the server after a question. When the server does not agree, the question stays open and says so. */
export function StopButton({ server, live }: StopButtonProps): React.ReactElement {
  const dialog: RefObject<HTMLDialogElement | null> = useRef<HTMLDialogElement>(null);
  const keepRunning: RefObject<HTMLButtonElement | null> = useRef<HTMLButtonElement>(null);
  const questionId: string = useId();
  const { failure, stop, forgetFailure }: StopWish = useStop(server, (): void => {
    dialog.current?.close();
    live.tellStopped();
  });

  function ask(): void {
    forgetFailure();
    dialog.current?.showModal();
    // The browser would begin on "Stop", which the repeat of a key that is held too long would press.
    keepRunning.current?.focus();
  }

  return (
    <>
      <button type="button" className={styles.button} onClick={ask}>
        {WORDING.stop}
      </button>
      <dialog ref={dialog} className={styles.dialog} aria-labelledby={questionId}>
        <h2 id={questionId}>{WORDING.question}</h2>
        <p>{WORDING.consequence}</p>
        <div role="alert" className={styles.failure}>
          {failure !== null && textOf(failure)}
        </div>
        <div className={styles.choices}>
          <button type="button" className={styles.button} onClick={stop}>
            {WORDING.confirm}
          </button>
          <button
            ref={keepRunning}
            type="button"
            className={styles.button}
            onClick={(): void => dialog.current?.close()}
          >
            {WORDING.keepRunning}
          </button>
        </div>
      </dialog>
    </>
  );
}

function textOf(failure: Error): string {
  return failure instanceof NoAnswerError ? WORDING.noAnswer : WORDING.notStopped;
}
