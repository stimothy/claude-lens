import { Settings } from "lucide-react";
import { Link } from "react-router";

import { BarLink } from "../look";
import { ThemeChoices, ThemeMenu } from "../theme";
import { ADDRESS_OF_SESSIONS, ADDRESS_OF_SETTINGS } from "./addresses";
import styles from "./frame.module.css";
import { Logo } from "./logo";

/** What the header needs from the frame. */
export interface HeaderProps {
  /** Keeps the theme and the color set that the user chooses. */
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
 * page, the links to the pages, the theme menu and the actions, and below it the notice. A narrow window leaves out the link
 * to the sessions, because the name leads there too.
 */
export function Header({ themeChoices, actions, notice, ref }: HeaderProps): React.ReactElement {
  return (
    <header ref={ref} className={styles.header}>
      <div className={styles.bar}>
        <Link to={ADDRESS_OF_SESSIONS} className={styles.home}>
          <Logo />
          claude-lens
        </Link>
        <nav aria-label="Pages" className={styles.pages}>
          <BarLink to={ADDRESS_OF_SESSIONS} name="Sessions" />
          <BarLink to={ADDRESS_OF_SETTINGS} name="Settings" icon={<Settings aria-hidden="true" />} />
        </nav>
        <ThemeMenu choices={themeChoices} />
        {actions}
      </div>
      {notice}
    </header>
  );
}
