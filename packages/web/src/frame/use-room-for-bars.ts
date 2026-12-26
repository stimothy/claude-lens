import { RefObject, useLayoutEffect } from "react";

// More than the outline of what has the focus, which stands outside it.
const ROOM_BESIDE_A_BAR_IN_PIXELS = 8;

/** A bar that stays in view, once the browser has it. */
export type Bar = RefObject<HTMLElement | null>;

/**
 * Tells the browser how much of the window the two bars take. Whatever it then scrolls to, such as what gets the focus, comes
 * to rest between them. It measures the bars, because a notice, a narrow window and a large text each make them higher.
 */
export function useRoomForBars(top: Bar, bottom: Bar): void {
  useLayoutEffect((): (() => void) => {
    const { style }: HTMLElement = document.documentElement;
    const bars: HTMLElement[] = [top.current, bottom.current].filter(
      (bar: HTMLElement | null): bar is HTMLElement => bar !== null,
    );
    const observer = new ResizeObserver(makeRoom);

    function makeRoom(): void {
      style.scrollPaddingBlock = bars
        .map(({ offsetHeight }: HTMLElement): string => `${offsetHeight + ROOM_BESIDE_A_BAR_IN_PIXELS}px`)
        .join(" ");
    }

    bars.forEach((bar: HTMLElement): void => observer.observe(bar));
    makeRoom();

    return (): void => {
      observer.disconnect();
      style.scrollPaddingBlock = "";
    };
  }, [top, bottom]);
}
