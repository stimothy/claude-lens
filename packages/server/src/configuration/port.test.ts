import { expect, Mock, test, vi } from "vitest";

import { checkPort, REFUSED_BY_BROWSERS } from "./port";

test.each([1024, 5999, 25367, 65535])("the port %i is fine", (port: number): void => {
  expect(checkPort(port)).toEqual({ port, problem: null });
});

test.each<[string, unknown]>([
  ["below the range", 1023],
  ["above the range", 65536],
  ["zero, which leaves the choice to the system", 0],
  ["a fraction", 4000.5],
  ["a text", "4000"],
  ["null", null],
])("a port that is %s is refused", (_name: string, port: unknown): void => {
  expect(checkPort(port)).toEqual({ port: null, problem: "has to be a whole number from 1024 to 65535" });
});

test("a port at which no browser opens a page is refused with the reason", (): void => {
  expect(checkPort(6000)).toEqual({
    port: null,
    problem: "cannot be 6000, because browsers open no page at that port",
  });
});

test("every port on the list is one that the rules for browsers refuse", async (): Promise<void> => {
  // Node.js keeps to the same rules. It looks at the port first, and otherwise hands the request to this, which sends none.
  const dispatch: Mock = vi.fn();

  for (const port of REFUSED_BY_BROWSERS) {
    await expect(
      fetch(`http://127.0.0.1:${port}`, { dispatcher: { dispatch } } as unknown as RequestInit),
    ).rejects.toMatchObject({
      cause: { message: "bad port" },
    });
  }

  expect(REFUSED_BY_BROWSERS).toHaveLength(19);
  expect(dispatch).not.toHaveBeenCalled();
});
