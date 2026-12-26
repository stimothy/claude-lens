import { useId } from "react";

import styles from "./panel.module.css";

/** What a panel needs from the part of the page that it stands in. */
export interface PanelProps {
  /** Says what the panel is about. */
  title: string;
  /**
   * Whether it holds nothing to see now. It then shows nothing and takes no room, but what is in it stays in the page: a
   * screen reader reads out a notice only in a place that it knows already.
   */
  isEmpty: boolean;
  /** What stands in it. */
  children: React.ReactNode;
}

/** A part of a page with a thin frame and a heading. */
export function Panel({ title, isEmpty, children }: PanelProps): React.ReactElement {
  const id: string = useId();

  return (
    <section aria-labelledby={isEmpty ? undefined : id} className={isEmpty ? undefined : styles.panel}>
      {!isEmpty && <h2 id={id}>{title}</h2>}
      <div className={isEmpty ? undefined : styles.body}>{children}</div>
    </section>
  );
}
