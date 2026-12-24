import { Link } from "react-router";

import { ThemeChoices, ThemeSwitch } from "../theme";
import styles from "./frame.module.css";

/** What the header needs from the frame. */
export interface HeaderProps {
  /** Keeps what the user chooses in the theme switch. */
  themeChoices: ThemeChoices;
}

/** The top of every page: the name of the tool, which leads to the first page, and the theme switch. */
export function Header({ themeChoices }: HeaderProps): React.ReactElement {
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.home}>
        claude-lens
      </Link>
      <ThemeSwitch choices={themeChoices} />
    </header>
  );
}
