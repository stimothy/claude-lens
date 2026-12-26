import { SunMoon } from "lucide-react";
import { RefObject, useId } from "react";

import { BarButton, usePopoverClosedElsewhere } from "../look";
import styles from "./theme-menu.module.css";
import { ThemeSwitch, ThemeSwitchProps } from "./theme-switch";

/**
 * A button for the bar at the top that opens the theme switch in a menu below it, because a thin bar has no room for its two
 * lists. The menu closes with Escape, and when the user presses or moves the focus elsewhere.
 */
export function ThemeMenu({ choices }: ThemeSwitchProps): React.ReactElement {
  const id: string = useId();
  const menu: RefObject<HTMLDivElement | null> = usePopoverClosedElsewhere();

  return (
    <>
      <BarButton name="Theme and colors" icon={<SunMoon aria-hidden="true" />} popoverTarget={id} />
      <div ref={menu} id={id} popover="auto" className={styles.menu}>
        <ThemeSwitch choices={choices} />
      </div>
    </>
  );
}
