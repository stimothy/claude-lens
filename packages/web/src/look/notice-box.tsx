import { CircleX } from "lucide-react";

import styles from "./notice-box.module.css";

/** What the box needs from the part of the page that it stands in. */
export interface NoticeBoxProps {
  /** Says what has failed. */
  text: string;
  /** What the user can do about it, such as a button. */
  children?: React.ReactNode;
}

/** A box that says that something has failed. A screen reader reads it out as soon as it appears. */
export function NoticeBox({ text, children }: NoticeBoxProps): React.ReactElement {
  return (
    <div role="alert" className={styles.box}>
      <p className={styles.text}>
        <CircleX aria-hidden="true" />
        <span>{text}</span>
      </p>
      {children}
    </div>
  );
}
