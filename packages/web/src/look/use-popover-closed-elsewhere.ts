import { RefObject, useEffect, useRef } from "react";

/**
 * Closes a popover when the focus moves elsewhere, wherever it was before, because the popover would then cover what has the
 * focus. The browser does the rest by itself: it closes the popover with Escape and when the user presses elsewhere.
 *
 * It stays open when its button gets the focus or something in it does, and when only the window loses the focus. It also
 * stays when an element around it gets the focus, as the browser does with the main part of the page when the user presses
 * the text of a popover in it, such as to copy that.
 *
 * @returns What the popover takes as its `ref`.
 */
export function usePopoverClosedElsewhere(): RefObject<HTMLDivElement | null> {
  const popover: RefObject<HTMLDivElement | null> = useRef<HTMLDivElement>(null);

  useEffect((): (() => void) => {
    // Only what gets the focus sends this event, so nothing happens when the focus just leaves the window.
    function closeWhenLeft({ target }: FocusEvent): void {
      const { current }: RefObject<HTMLDivElement | null> = popover;
      if (current !== null && target instanceof Node && !belongsTo(current, target)) {
        current.hidePopover();
      }
    }

    document.addEventListener("focusin", closeWhenLeft);

    return (): void => document.removeEventListener("focusin", closeWhenLeft);
  }, []);

  return popover;
}

function belongsTo(popover: HTMLElement, target: Node): boolean {
  const isItsButton: boolean = target instanceof HTMLButtonElement && target.popoverTargetElement === popover;

  return isItsButton || popover.contains(target) || target.contains(popover);
}
