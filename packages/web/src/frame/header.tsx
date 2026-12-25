import { Link } from "react-router";

import { ThemeChoices, ThemeSwitch } from "../theme";
import styles from "./frame.module.css";

/** What the header needs from the frame. */
export interface HeaderProps {
  /** Keeps what the user chooses in the theme switch. */
  themeChoices: ThemeChoices;
  /** What the user can do from every page. */
  actions: React.ReactNode;
}

/** The top of every page: the name of the tool, which leads to the first page, the theme switch and the actions. */
export function Header({ themeChoices, actions }: HeaderProps): React.ReactElement {
  return (
    <header className={styles.header}>
      <Link to="/" className={styles.home}>
        claude-lens
      </Link>
      <div className={styles.tools}>
        <ThemeSwitch choices={themeChoices} />
        {actions}
      </div>
    </header>
  );
}
