import { expect, Mock, test, vi } from "vitest";

import { Alarm } from "./alarm";
import { MadeUpClock } from "./made-up-clock.test-helper";

test("an alarm that is set again while its time runs rings once, at the first time", async (): Promise<void> => {
  const clock = new MadeUpClock();
  const ring: Mock = vi.fn();
  const alarm = new Alarm(clock, 100, ring);

  alarm.set();
  await clock.pass(60);
  alarm.set();
  await clock.pass(40);
  const ringsAtTheFirstTime: number = ring.mock.calls.length;
  await clock.pass(100);

  expect(ringsAtTheFirstTime).toBe(1);
  expect(ring).toHaveBeenCalledOnce();
});

test.each([
  { after: "it has rung", stop: (_alarm: Alarm, clock: MadeUpClock): Promise<void> => clock.pass(100), rings: 2 },
  {
    after: "it was cancelled",
    stop: (alarm: Alarm): Promise<void> => {
      alarm.cancel();

      return Promise.resolve();
    },
    rings: 1,
  },
])("an alarm can be set again after $after", async ({ stop, rings }: SetAgain): Promise<void> => {
  const clock = new MadeUpClock();
  const ring: Mock = vi.fn();
  const alarm = new Alarm(clock, 100, ring);
  alarm.set();
  await stop(alarm, clock);

  alarm.set();
  await clock.pass(100);

  expect(ring).toHaveBeenCalledTimes(rings);
});

interface SetAgain {
  stop: (alarm: Alarm, clock: MadeUpClock) => Promise<void>;
  rings: number;
}
