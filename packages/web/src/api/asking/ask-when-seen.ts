import { RequestGate } from "./request-gate";

const EVERYTHING: string[] = [];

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
    // Every page load ends with this event, and only one that brings a page back is marked.
    if ("persisted" in event && event.persisted === true) {
      gate.askAgain(EVERYTHING);
    }
  });
}
