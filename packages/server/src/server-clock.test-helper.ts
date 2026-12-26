import { vi } from "vitest";

import { until } from "./started-server.test-helper";
import { MadeUpClock } from "./transcripts/following/made-up-clock.test-helper";
import { SYSTEM_CLOCK } from "./transcripts/following/system-clock";

// As long as the longest pause of a server that follows the transcripts, so that every timer of it rings at each step.
const STEP_IN_MILLISECONDS = 30_000;

/**
 * The clock of the servers that a test starts, on which time passes only while the test waits for something.
 *
 * A server also waits for files and for the network, which no clock shows. Something that a test waits for can therefore
 * set its timer only after a step, so there is no way to let time pass just once.
 */
export class ServerClock {
  private readonly clock = new MadeUpClock();

  /** Sets every timer of the servers on a clock of the test, until the mocks are restored. */
  static inPlaceOfTheSystemClock(): ServerClock {
    const serverClock = new ServerClock();
    vi.spyOn(SYSTEM_CLOCK, "after").mockImplementation((milliseconds: number, ring: () => void): (() => void) =>
      serverClock.clock.after(milliseconds, ring),
    );

    return serverClock;
  }

  /** How many timers still wait to ring. */
  get waitingTimers(): number {
    return this.clock.waitingTimers;
  }

  /** Lets time pass, step by step, until something is so, and fails when it does not come. */
  async passUntil(isSo: () => boolean | Promise<boolean>): Promise<void> {
    await until(async (): Promise<boolean> => {
      await this.clock.pass(STEP_IN_MILLISECONDS);

      return isSo();
    });
  }
}
