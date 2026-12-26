import { RefObject, useEffect, useRef } from "react";
import { Location, Outlet, ScrollRestoration, useLocation } from "react-router";

import { ThemeChoices } from "../theme";
import { Footer } from "./footer";
import styles from "./frame.module.css";
import { Header } from "./header";
import { useRoomForBars } from "./use-room-for-bars";

/** What the frame needs from the code that puts pages into it. */
export interface FrameProps {
  /** Keeps the theme and the color set that the user chooses. */
  themeChoices: ThemeChoices;
  /** What the user can do from every page. It stands at the end of the bar at the top. */
  actions?: React.ReactNode;
  /** What every page says of itself as a whole. It stands below the bar at the top and stays in view with it. */
  notice?: React.ReactNode;
  /** What always shows of the tool. It stands in the footer. */
  state?: React.ReactNode;
}

/**
 * What stands around every page. The header and the footer stay in view, and the page scrolls between them. The
 * first button takes the keyboard past the header, straight to the page. When another page or another part of a list is
 * shown, the focus moves to it, because the link that led there may be gone. A new page begins at its top, and "Back" leads
 * to the place that the user had left.
 */
export function Frame({ themeChoices, actions, notice, state }: FrameProps): React.ReactElement {
  const header: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const footer: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const content: RefObject<HTMLElement | null> = useRef<HTMLElement>(null);
  const { pathname, search }: Location = useLocation();
  const address: string = pathname + search;
  const shownAddress: RefObject<string> = useRef<string>(address);

  useRoomForBars({ header, content, footer });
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
      <Header ref={header} themeChoices={themeChoices} actions={actions} notice={notice} />
      <main ref={content} tabIndex={-1} className={styles.content}>
        <Outlet />
      </main>
      <Footer ref={footer} state={state} />
      <ScrollRestoration />
    </div>
  );
}
