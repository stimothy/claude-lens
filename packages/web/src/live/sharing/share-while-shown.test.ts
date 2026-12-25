import { expect, test } from "vitest";

import { SeenDocument } from "../../api";
import { shareWhileShown } from "./share-while-shown";

test.each([
  ["becomes visible or is hidden", "document", new Event("visibilitychange"), ["greet"]],
  ["goes on after the browser had frozen it", "document", new Event("resume"), ["greet"]],
  ["is left", "window", new Event("pagehide"), ["leave"]],
  ["is brought back from the memory of the browser", "window", pageShow({ persisted: true }), ["start"]],
  ["is loaded", "window", pageShow({ persisted: false }), []],
])("a page that %s", (_: string, target: string, event: Event, expected: string[]): void => {
  const calls: string[] = [];
  const document: SeenDocument = Object.assign(new EventTarget(), { hidden: false });
  const window = new EventTarget();
  shareWhileShown(
    {
      start: (): void => void calls.push("start"),
      greet: (): void => void calls.push("greet"),
      leave: (): void => void calls.push("leave"),
    },
    document,
    window,
  );

  (target === "document" ? document : window).dispatchEvent(event);

  expect(calls).toEqual(["start", ...expected]);
});

function pageShow({ persisted }: { persisted: boolean }): Event {
  return Object.assign(new Event("pageshow"), { persisted });
}
