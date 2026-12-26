import { RefObject, useLayoutEffect } from "react";

// More than the outline of what has the focus, which stands outside it.
const ROOM_BESIDE_A_BAR_IN_PIXELS = 8;
const ROOM_FOR_HEADER = "--room-for-header";

/** The elements of the frame that share the height of the window. */
export interface PartsOfFrame {
  /** Stays in view at the top. */
  header: RefObject<HTMLElement | null>;
  /** Holds the page, which scrolls below both bars. */
  content: RefObject<HTMLElement | null>;
  /** Stays in view at the bottom. */
  footer: RefObject<HTMLElement | null>;
}

interface Heights {
  header: number;
  footer: number;
}

/**
 * Keeps what has the focus between the two bars. It tells the browser how much of the window they take, so that whatever the
 * browser scrolls to comes to rest between them. It measures them, because a notice, a narrow window and a large text each
 * make them higher. That can happen while nobody scrolls, so when a bar that grows hides what has the focus, it brings that
 * back. What stands on the bar at the top needs no such room, so frame.module.css takes it back there, by the property that
 * this sets.
 */
export function useRoomForBars({ header, content, footer }: PartsOfFrame): void {
  useLayoutEffect((): (() => void) | undefined => {
    const [top, page, bottom]: (HTMLElement | null)[] = [header.current, content.current, footer.current];
    if (!top || !page || !bottom) {
      return undefined;
    }

    const { style }: HTMLElement = document.documentElement;
    let heights: Heights = makeRoom(top, bottom);
    const observer = new ResizeObserver((): void => {
      const earlier: Heights = heights;
      heights = makeRoom(top, bottom);
      const focused: Element | null = document.activeElement;
      if (focused !== null && focused !== page && page.contains(focused) && isNewlyCovered(focused, earlier, heights)) {
        focused.scrollIntoView({ block: "nearest" });
      }
    });
    observer.observe(top);
    observer.observe(bottom);

    return (): void => {
      observer.disconnect();
      style.scrollPaddingBlock = "";
      style.removeProperty(ROOM_FOR_HEADER);
    };
  }, [header, content, footer]);
}

function makeRoom(top: HTMLElement, bottom: HTMLElement): Heights {
  const { style }: HTMLElement = document.documentElement;
  const heights: Heights = { header: top.offsetHeight, footer: bottom.offsetHeight };
  const roomForHeader = `${heights.header + ROOM_BESIDE_A_BAR_IN_PIXELS}px`;
  style.scrollPaddingBlock = `${roomForHeader} ${heights.footer + ROOM_BESIDE_A_BAR_IN_PIXELS}px`;
  style.setProperty(ROOM_FOR_HEADER, roomForHeader);

  return heights;
}

// Whether a change of the bars has hidden more of an element that was in view before. What was wholly behind a bar or outside
// the window is there because the user has scrolled it away.
function isNewlyCovered(element: Element, earlier: Heights, now: Heights): boolean {
  const { top, bottom }: DOMRect = element.getBoundingClientRect();
  const headerGrowth: number = now.header - earlier.header;
  const footerGrowth: number = now.footer - earlier.footer;
  // The browser holds a scrolled page in its place when the header grows, and only a page at its very top is pushed down.
  const push: number = window.scrollY === 0 ? headerGrowth : 0;
  const wasInView: boolean = bottom - push > earlier.header && top - push < window.innerHeight - earlier.footer;
  const isBehindHeader: boolean = top < now.header;
  const isBehindFooter: boolean = bottom > window.innerHeight - now.footer;

  return wasInView && ((headerGrowth > push && isBehindHeader) || (footerGrowth + push > 0 && isBehindFooter));
}
