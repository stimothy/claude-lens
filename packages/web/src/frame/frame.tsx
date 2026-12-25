import { RefObject, useEffect, useRef } from "react";
import { Location, Outlet, ScrollRestoration, useLocation } from "react-router";

import { ThemeChoices } from "../theme";
import { Footer } from "./footer";
import styles from "./frame.module.css";
import { Header } from "./header";

/** What the frame needs from the code that puts pages into it. */
export interface FrameProps {
  /** Keeps what the user chooses in the theme switch. */
  themeChoices: ThemeChoices;
  /** What the user can do from every page. It stands at the end of the header. */
  actions?: React.ReactNode;
  /** What every page says above its own content. */
  notice?: React.ReactNode;
}

/**
 * What stands around every page. Its first button takes the keyboard past the header, straight to the page. When another
 * page or another part of a list is shown, the focus moves to it, because the link that led there may be gone. A new page
 * begins at its top, and "Back" leads to the place that the user had left.
 */
export function Frame({ themeChoices, actions, notice }: FrameProps): React.ReactElement {
  const content: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const { pathname, search }: Location = useLocation();
  const address: string = pathname + search;
  const shownAddress: RefObject<string> = useRef<string>(address);

  useEffect((): void => {
    // The first page leaves the focus where the browser puts it.
    if (address !== shownAddress.current) {
      shownAddress.current = address;
      // The router decides which place is in view.
      content.current?.focus({ preventScroll: true });
    }
  }, [address]);

  return (
    <div className={styles.frame}>
      <button type="button" className={styles.skip} onClick={(): void => content.current?.focus()}>
        Skip to the content
      </button>
      <Header themeChoices={themeChoices} actions={actions} />
      <main ref={content} tabIndex={-1} className={styles.content}>
        {notice}
        <Outlet />
      </main>
      <Footer />
      <ScrollRestoration />
    </div>
  );
}
