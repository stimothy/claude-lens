import { afterEach, expect, test, vi } from "vitest";

import { EndOfLockRequest } from "../sharing/leader-lock";
import { BrowserLeaderLock } from "./browser-leader-lock";

afterEach((): void => {
  vi.unstubAllGlobals();
});

// The stories run the lock of the real browser. A browser that has none or refuses it can only be made up.
test.each<[string, object, EndOfLockRequest]>([
  ["has no locks", {}, "refused"],
  ["refuses its locks to the page", { locks: failingWith("SecurityError") }, "refused"],
  ["drops the request", { locks: failingWith("AbortError") }, "interrupted"],
])("a browser that %s", async (_: string, navigator: object, expected: EndOfLockRequest): Promise<void> => {
  vi.stubGlobal("navigator", navigator);
  const { promise: ended, resolve: onEnded }: PromiseWithResolvers<EndOfLockRequest> = Promise.withResolvers();

  new BrowserLeaderLock("made-up").request({
    takeOver: false,
    onGranted: (): void => expect.unreachable("Nobody has given the lock."),
    onEnded,
  });

  expect(await ended).toBe(expected);
});

test("a page that has withdrawn its request does not lead when the browser gives it the lock after all", (): void => {
  let giveLock: () => Promise<void> = (): Promise<void> => expect.unreachable("Nobody has asked for the lock.");
  const request = (_: string, __: LockOptions, onGiven: () => Promise<void>): Promise<void> => {
    giveLock = onGiven;

    return Promise.resolve();
  };
  vi.stubGlobal("navigator", { locks: { request } });
  const onGranted: () => void = vi.fn<() => void>();
  const withdraw: () => void = new BrowserLeaderLock("made-up").request({
    takeOver: true,
    onGranted,
    onEnded: (): void => undefined,
  });

  withdraw();
  void giveLock();

  expect(onGranted).not.toHaveBeenCalled();
});

function failingWith(name: string): object {
  return { request: (): Promise<never> => Promise.reject(new DOMException("Made up", name)) };
}
