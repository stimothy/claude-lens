import { EVERYTHING, RequestGate } from "./request-gate";

/** The part of the document that tells whether a person can see the page. */
export type SeenDocument = EventTarget & Pick<Document, "hidden">;

/**
 * Has a page ask for everything it shows whenever it is seen again: when it becomes visible, when the browser brings it
 * back from its memory after "Back", and when the browser goes on with it after it was frozen.
 */
export function askWhenSeen(gate: Pick<RequestGate, "askAgain">, document: SeenDocument, window: EventTarget): void {
  document.addEventListener("visibilitychange", (): void => {
    if (!document.hidden) {
      gate.askAgain(EVERYTHING);
    }
  });
  document.addEventListener("resume", (): void => gate.askAgain(EVERYTHING));
  window.addEventListener("pageshow", (event: Event): void => {
    if (bringsPageBack(event)) {
      gate.askAgain(EVERYTHING);
    }
  });
}

/** Tells whether a `pageshow` brings a page back from the memory of the browser. Every load of a page ends with one too. */
export function bringsPageBack(event: Event): boolean {
  return "persisted" in event && event.persisted === true;
}
