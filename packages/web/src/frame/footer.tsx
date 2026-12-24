import styles from "./frame.module.css";

/** The bottom of every page. It tells the user that their sessions stay on their machine. */
export function Footer(): React.ReactElement {
  return <footer className={styles.footer}>claude-lens runs only on this computer.</footer>;
}
