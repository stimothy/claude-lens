import { afterEach, beforeEach, expect, test, vi } from "vitest";

import { BrowserPageChannel } from "./browser-page-channel";

let channel: PropertyDescriptor | undefined;

beforeEach((): void => {
  channel = Object.getOwnPropertyDescriptor(globalThis, "BroadcastChannel");
});

afterEach((): void => {
  Object.defineProperty(globalThis, "BroadcastChannel", channel ?? {});
});

test("a browser without such a channel gives none", (): void => {
  Reflect.deleteProperty(globalThis, "BroadcastChannel");

  expect(BrowserPageChannel.join("made-up")).toBeNull();
});

test("a browser that refuses such a channel to the page gives none", (): void => {
  Object.defineProperty(globalThis, "BroadcastChannel", { configurable: true, value: refuse, writable: true });

  expect(BrowserPageChannel.join("made-up")).toBeNull();
});

test("a browser with such a channel gives it", (): void => {
  Object.defineProperty(globalThis, "BroadcastChannel", { configurable: true, value: vi.fn(), writable: true });

  expect(BrowserPageChannel.join("made-up")).toBeInstanceOf(BrowserPageChannel);
});

// Can be called with `new`, as an arrow function cannot.
function refuse(): never {
  throw new DOMException("Made up", "SecurityError");
}
