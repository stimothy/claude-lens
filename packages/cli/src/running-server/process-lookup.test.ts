import { afterEach, expect, MockInstance, test, vi } from "vitest";

import { isAlive } from "./process-lookup";

afterEach((): void => {
  vi.restoreAllMocks();
});

test("a process is looked for with the signal 0, which reaches none", (): void => {
  const kill: MockInstance<typeof process.kill> = vi.spyOn(process, "kill").mockReturnValue(true);

  const alive: boolean = isAlive(4711);

  expect(alive).toBe(true);
  expect(kill).toHaveBeenCalledExactlyOnceWith(4711, 0);
});

test.each<[string, string]>([
  ["does not exist", "ESRCH"],
  ["belongs to another user", "EPERM"],
])("a process that %s is not one of this user", (_name: string, code: string): void => {
  haveKillFailWith(code);

  expect(isAlive(4711)).toBe(false);
});

test("a failure that says nothing of the process is no answer", (): void => {
  haveKillFailWith("EINVAL");

  expect((): boolean => isAlive(4711)).toThrow("made up");
});

function haveKillFailWith(code: string): void {
  vi.spyOn(process, "kill").mockImplementation((): never => {
    throw Object.assign(new Error("made up"), { code });
  });
}
