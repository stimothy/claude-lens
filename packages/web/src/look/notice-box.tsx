import styles from "./notice-box.module.css";

/** What the box needs from the part of the page that it stands in. */
export interface NoticeBoxProps {
  /** What the notice says, or `null` while there is nothing to say. */
  children: React.ReactNode;
}

/**
 * A box around a notice, which a screen reader reads out when it appears. Render it also while there is nothing to say: it
 * then shows nothing and takes no room, but only a box that is there already is read out once it says something.
 */
export function NoticeBox({ children }: NoticeBoxProps): React.ReactElement {
  return (
    <div role="status" className={styles.box}>
      {children}
    </div>
  );
}
