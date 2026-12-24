import { Clock } from "./clock";

interface Timer {
  ringsAt: number;
  ring: () => void;
}

/** A clock whose time passes only when a test says so. */
export class MadeUpClock implements Clock {
  /** How often the code under test gave way to the rest of the process. */
  timesGivenWay = 0;
  private now = 0;
  private readonly timers = new Set<Timer>();

  /** How many timers still wait to ring. */
  get waitingTimers(): number {
    return this.timers.size;
  }

  /** Keeps the timer until enough time has passed. */
  after(milliseconds: number, ring: () => void): () => void {
    const timer: Timer = { ringsAt: this.now + milliseconds, ring };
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

  /** Lets time pass, rings every timer that is then due, and waits until the code under test has done what follows. */
  async pass(milliseconds: number): Promise<void> {
    this.now += milliseconds;
    for (const timer of [...this.timers]) {
      if (timer.ringsAt <= this.now) {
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
