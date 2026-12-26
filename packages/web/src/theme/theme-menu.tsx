import { SunMoon } from "lucide-react";
import { RefObject, useEffect, useId, useRef } from "react";

import { BarButton } from "../look";
import styles from "./theme-menu.module.css";
import { ThemeSwitch, ThemeSwitchProps } from "./theme-switch";

/**
 * A button for the bar at the top that opens the theme switch in a menu below it, because a thin bar has no room for its two
 * lists. The browser closes the menu with Escape and when the user presses elsewhere. It also closes when the focus moves
 * elsewhere, because it would then cover what has the focus.
 */
export function ThemeMenu({ choices }: ThemeSwitchProps): React.ReactElement {
  const id: string = useId();
  const menu: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);

  useEffect((): (() => void) => {
    // Only what gets the focus sends this event, so the menu stays open when the focus just leaves the window.
    function closeWhenLeft({ target }: FocusEvent): void {
      const isItsButton: boolean = target instanceof HTMLButtonElement && target.popoverTargetElement === menu.current;
      if (target instanceof Node && !isItsButton && !menu.current?.contains(target)) {
        menu.current?.hidePopover();
      }
    }

    document.addEventListener("focusin", closeWhenLeft);

    return (): void => document.removeEventListener("focusin", closeWhenLeft);
  }, []);

  return (
    <>
      <BarButton name="Theme and colors" icon={<SunMoon aria-hidden="true" />} popoverTarget={id} />
      <div ref={menu} id={id} popover="auto" className={styles.menu}>
        <ThemeSwitch choices={choices} />
      </div>
    </>
  );
}
