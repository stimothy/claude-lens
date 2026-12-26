import { Link } from "react-router";

import { ThemeChoices, ThemeMenu } from "../theme";
import styles from "./frame.module.css";
import { Logo } from "./logo";

/** What the header needs from the frame. */
export interface HeaderProps {
  /** Keeps what the user chooses in the theme menu. */
  themeChoices: ThemeChoices;
  /** What the user can do from every page. */
  actions: React.ReactNode;
  /** What every page says of itself as a whole. */
  notice: React.ReactNode;
  /** Reaches the element itself, for the frame, which has to know how high it is. */
  ref: React.Ref<HTMLElement>;
}

/**
 * The top of every page, which stays in view: a dark bar with the logo and the name of the tool, which lead to the first
 * page, the theme menu and the actions, and below it the notice.
 */
export function Header({ themeChoices, actions, notice, ref }: HeaderProps): React.ReactElement {
  return (
    <header ref={ref} className={styles.header}>
      <div className={styles.bar}>
        <Link to="/" className={styles.home}>
          <Logo />
          claude-lens
        </Link>
        <ThemeMenu choices={themeChoices} />
        {actions}
      </div>
      {notice}
    </header>
  );
}
