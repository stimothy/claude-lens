import { Clock } from "./clock";

/** Rings once, a fixed time after it was first set. Setting it again before that changes nothing. */
export class Alarm {
  private readonly clock: Clock;
  private readonly milliseconds: number;
  private readonly ring: () => void;
  private cancelTimer: (() => void) | null = null;

  /** Prepares the alarm without setting it. */
  constructor(clock: Clock, milliseconds: number, ring: () => void) {
    this.clock = clock;
    this.milliseconds = milliseconds;
    this.ring = ring;
  }

  /** Starts the time, unless it is already running. */
  set(): void {
    this.cancelTimer ??= this.clock.after(this.milliseconds, (): void => {
      this.cancelTimer = null;
      this.ring();
    });
  }

  /** Stops the time, so that the alarm does not ring until it is set again. */
  cancel(): void {
    this.cancelTimer?.();
    this.cancelTimer = null;
  }
}
