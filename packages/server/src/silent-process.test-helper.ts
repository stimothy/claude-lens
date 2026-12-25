import { expect, MockInstance, vi } from "vitest";

type ConsoleMethod = "debug" | "error" | "info" | "log" | "trace" | "warn";

/**
 * Watches the console and the two streams of the process that runs the tests, and gives a function that checks that
 * nothing was written to them. A server that writes there itself goes around the one place through which it has to write.
 */
export function watchTheProcess(): () => void {
  const writers: MockInstance[] = [
    vi.spyOn(process.stdout, "write").mockReturnValue(true),
    vi.spyOn(process.stderr, "write").mockReturnValue(true),
    ...(["debug", "error", "info", "log", "trace", "warn"] as const).map((method: ConsoleMethod): MockInstance =>
      vi.spyOn(console, method).mockReturnValue(undefined),
    ),
  ];

  return (): void => {
    for (const writer of writers) {
      expect(writer).not.toHaveBeenCalled();
    }
  };
}
