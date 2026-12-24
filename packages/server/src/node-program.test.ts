import { EventEmitter } from "node:events";
import { expect, Mock, test, vi } from "vitest";

import { NodeProgram } from "./node-program";

test("the clock of the program never goes back", (): void => {
  const program = new NodeProgram(new EventEmitter());

  const first: number = program.now();

  expect(program.now()).toBeGreaterThanOrEqual(first);
  // Counts from the start of the process, so changing the time of the computer does not move it.
  expect(first).toBeLessThan(Date.now() / 2);
});

test("every signal by which a person, a system or a closed terminal ends a program is heard", (): void => {
  const signals = new EventEmitter();
  const listener: Mock<() => void> = vi.fn<() => void>();

  new NodeProgram(signals).onSignal(listener);
  for (const signal of ["SIGINT", "SIGTERM", "SIGHUP", "SIGINT"]) {
    signals.emit(signal);
  }

  expect(listener).toHaveBeenCalledTimes(4);
});
