import { expect, Mock, test, vi } from "vitest";

import { askWhenSeen, SeenDocument } from "./ask-when-seen";

test.each([
  ["becomes visible", false, new Event("visibilitychange"), "document", 1],
  ["is hidden", true, new Event("visibilitychange"), "document", 0],
  ["goes on after the browser had frozen it", false, new Event("resume"), "document", 1],
  ["is brought back from the memory of the browser", false, pageShow({ persisted: true }), "window", 1],
  ["is loaded", false, pageShow({ persisted: false }), "window", 0],
])("a page that %s: hidden %s", (_: string, hidden: boolean, event: Event, target: string, times: number): void => {
  const askAgain: Mock<(questions: readonly unknown[]) => void> = vi.fn<(questions: readonly unknown[]) => void>();
  const page: SeenDocument = Object.assign(new EventTarget(), { hidden });
  const window = new EventTarget();
  askWhenSeen({ askAgain }, page, window);

  (target === "document" ? page : window).dispatchEvent(event);

  expect(askAgain).toHaveBeenCalledTimes(times);
  expect(askAgain.mock.calls.flat()).toEqual(times === 0 ? [] : [[]]);
});

function pageShow({ persisted }: { persisted: boolean }): Event {
  return Object.assign(new Event("pageshow"), { persisted });
}
