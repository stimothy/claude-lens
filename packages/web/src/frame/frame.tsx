import { RefObject, useRef } from "react";
import { Outlet } from "react-router";

import { ThemeChoices } from "../theme";
import { Footer } from "./footer";
import styles from "./frame.module.css";
import { Header } from "./header";

/** What the frame needs from the code that puts pages into it. */
export interface FrameProps {
  /** Keeps what the user chooses in the theme switch. */
  themeChoices: ThemeChoices;
}

/** What stands around every page. Its first button takes the keyboard past the header, straight to the page. */
export function Frame({ themeChoices }: FrameProps): React.ReactElement {
  const content: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);

  return (
    <div className={styles.frame}>
      <button type="button" className={styles.skip} onClick={(): void => content.current?.focus()}>
        Skip to the content
      </button>
      <Header themeChoices={themeChoices} />
      <main ref={content} tabIndex={-1} className={styles.content}>
        <Outlet />
      </main>
      <Footer />
    </div>
  );
}
