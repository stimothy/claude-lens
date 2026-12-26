import { Clock } from "./clock";

/** When the time of a made-up clock begins. */
export const CLOCK_START = new Date("2026-01-15T10:00:00Z");

interface Timer {
  ringsAt: number;
  ring: () => void;
}

/** A clock whose time passes only when a test says so. */
export class MadeUpClock implements Clock {
  /** How often the code under test gave way to the rest of the process. */
  timesGivenWay = 0;
  private passed = 0;
  private readonly timers = new Set<Timer>();

  /** How many timers still wait to ring. */
  get waitingTimers(): number {
    return this.timers.size;
  }

  /** Keeps the timer until enough time has passed. */
  after(milliseconds: number, ring: () => void): () => void {
    const timer: Timer = { ringsAt: this.passed + milliseconds, ring };
    this.timers.add(timer);

    return (): void => {
      this.timers.delete(timer);
    };
  }

  /** Goes on at once. */
  giveWay(): Promise<void> {
    this.timesGivenWay += 1;

    return Promise.resolve();
  }

  /** The time of day, which is the start and the time that has passed since. */
  now(): Date {
    return new Date(CLOCK_START.getTime() + this.passed);
  }

  /**
   * Lets time pass, rings every timer that is then due, and waits until the code under test has done what follows.
   *
   * It is only for code whose parts are all made up. Code that reads a real file or asks a real server is still under way
   * when this ends, so an integration test may not import this clock.
   */
  async pass(milliseconds: number): Promise<void> {
    this.passed += milliseconds;
    for (const timer of [...this.timers]) {
      if (timer.ringsAt <= this.passed) {
        this.timers.delete(timer);
        timer.ring();
      }
    }
    await everythingIsDone();
  }
}

/**
 * Waits until the code under test can do nothing more. No made-up part waits for anything outside the process, so all
 * that is under way ends before the event loop has its next turn. No time is measured.
 */
export function everythingIsDone(): Promise<void> {
  return new Promise((resolve: () => void): void => {
    setImmediate(resolve);
  });
}
