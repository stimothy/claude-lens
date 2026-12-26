import { NavLink } from "react-router";

import styles from "./bar-button.module.css";

/** What a link in the bar at the top needs from the part of the app that it belongs to. */
export interface BarLinkProps {
  /** The address that it leads to. */
  to: string;
  /**
   * Names the page. A narrow window shows the icon alone. A screen reader then still reads out the name, and the browser shows
   * it below the mouse.
   */
  name: string;
  /** Stands for the page where the window has no room for its name. A link without one is left out there. */
  icon?: React.ReactNode;
}

/** A link in the dark bar at the top. It is marked by its color and a line while its page is shown. */
export function BarLink({ to, name, icon }: BarLinkProps): React.ReactElement {
  const isLeftOut: boolean = icon === undefined;

  return (
    <NavLink
      to={to}
      end
      className={isLeftOut ? `${styles.button} ${styles.leftOut}` : styles.button}
      aria-label={name}
      title={isLeftOut ? undefined : name}
    >
      {!isLeftOut && <span className={styles.icon}>{icon}</span>}
      <span className={styles.word}>{name}</span>
    </NavLink>
  );
}
