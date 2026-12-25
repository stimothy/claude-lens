import styles from "./reading-notices.module.css";

/** What the notice needs. */
export interface UnfoldingNoticeProps {
  /** What always shows. */
  summary: string;
  /** What shows once the user has unfolded the notice. */
  children: React.ReactNode;
}

/** One line about something that is wrong, which unfolds to what is known of it. */
export function UnfoldingNotice({ summary, children }: UnfoldingNoticeProps): React.ReactElement {
  return (
    <details className={styles.unfolding}>
      <summary>{summary}</summary>
      {children}
    </details>
  );
}
