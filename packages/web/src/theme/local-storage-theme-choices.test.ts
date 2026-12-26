import { afterEach, expect, Mock, test, vi } from "vitest";

import { LocalStorageThemeChoices } from "./local-storage-theme-choices";

afterEach((): void => {
  vi.unstubAllGlobals();
});

test.each([
  ["another page has written", new Event("storage"), 1],
  ["the page is brought back from the memory of the browser", pageShow({ persisted: true }), 1],
  ["the page is loaded", pageShow({ persisted: false }), 0],
])("when %s, a choice can have been made elsewhere", (_: string, event: Event, times: number): void => {
  const page = new EventTarget();
  vi.stubGlobal("window", page);
  const listener: Mock<() => void> = vi.fn<() => void>();
  const stop: () => void = new LocalStorageThemeChoices().onChangeElsewhere(listener);

  page.dispatchEvent(event);

  expect(listener).toHaveBeenCalledTimes(times);
  stop();
  page.dispatchEvent(event);
  expect(listener).toHaveBeenCalledTimes(times);
});

function pageShow({ persisted }: { persisted: boolean }): Event {
  return Object.assign(new Event("pageshow"), { persisted });
}
