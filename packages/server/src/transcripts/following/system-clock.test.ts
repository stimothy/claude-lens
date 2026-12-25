import { afterEach, beforeEach, expect, Mock, test, vi } from "vitest";

import { SYSTEM_CLOCK } from "./system-clock";

beforeEach((): void => {
  vi.useFakeTimers();
});

afterEach((): void => {
  vi.useRealTimers();
});

test("a timer rings once when its time is over", (): void => {
  const ring: Mock = vi.fn();
  SYSTEM_CLOCK.after(100, ring);

  vi.advanceTimersByTime(99);
  const callsBefore: number = ring.mock.calls.length;
  vi.advanceTimersByTime(1000);

  expect(callsBefore).toBe(0);
  expect(ring).toHaveBeenCalledOnce();
});

test("a cancelled timer never rings", (): void => {
  const ring: Mock = vi.fn();
  const cancel: () => void = SYSTEM_CLOCK.after(100, ring);

  cancel();
  vi.advanceTimersByTime(1000);

  expect(ring).not.toHaveBeenCalled();
});

test("the time of day is that of the computer", (): void => {
  vi.setSystemTime(new Date("2026-01-15T10:00:00Z"));

  expect(SYSTEM_CLOCK.now()).toEqual(new Date("2026-01-15T10:00:00Z"));
});

test("giving way lets what already waits go first", async (): Promise<void> => {
  const order: string[] = [];
  setImmediate((): void => {
    order.push("a request");
  });
  const following: Promise<void> = SYSTEM_CLOCK.giveWay().then((): void => {
    order.push("the next step");
  });

  await vi.runAllTimersAsync();
  await following;

  expect(order).toEqual(["a request", "the next step"]);
});
