import { SunMoon } from "lucide-react";
import { useId } from "react";

import { BarButton } from "../look";
import styles from "./theme-menu.module.css";
import { ThemeSwitch, ThemeSwitchProps } from "./theme-switch";

/**
 * A button for the bar at the top that opens the theme switch in a menu below it, because a thin bar has no room for its two
 * lists. The browser closes the menu with Escape and when the user presses elsewhere.
 */
export function ThemeMenu({ choices }: ThemeSwitchProps): React.ReactElement {
  const id: string = useId();

  return (
    <>
      <BarButton name="Theme and colors" icon={<SunMoon aria-hidden="true" />} popoverTarget={id} />
      <div id={id} popover="auto" className={styles.menu}>
        <ThemeSwitch choices={choices} />
      </div>
    </>
  );
}
