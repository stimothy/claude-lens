import styles from "./frame.module.css";

/** What the footer needs from the frame. */
export interface FooterProps {
  /** What always shows of the tool, such as how the reading goes. */
  state: React.ReactNode;
  /** Reaches the element itself, for the frame, which has to know how high it is. */
  ref?: React.Ref<HTMLElement>;
}

/** The bottom of every page, which stays in view. It also tells the user that their sessions stay on their machine. */
export function Footer({ state, ref }: FooterProps): React.ReactElement {
  return (
    <footer ref={ref} className={styles.footer}>
      {state}
      <span>Runs only on this computer</span>
    </footer>
  );
}
