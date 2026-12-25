import { expect, test } from "vitest";

import { PendingChanges } from "./pending-changes";

test("every change is told once, however often it came, and nothing is left behind", (): void => {
  const pending = new PendingChanges();

  pending.add({ kind: "running" });
  pending.add({ kind: "sessions", sessionIds: ["a", "b"] });
  pending.add({ kind: "reading" });
  pending.add({ kind: "sessions", sessionIds: ["b", "c"] });
  pending.add({ kind: "reading" });

  expect(pending.isEmpty).toBe(false);
  expect(pending.take()).toBe(
    'event: sessions\ndata: {"sessionIds":["a","b","c"]}\n\nevent: reading\ndata: {}\n\nevent: running\ndata: {}\n\n',
  );
  expect(pending.isEmpty).toBe(true);
  expect(pending.take()).toBe("");
});

test.each([
  { count: 100, named: true },
  { count: 101, named: false },
])("$count sessions are named: $named", ({ count, named }: { count: number; named: boolean }): void => {
  const sessionIds: string[] = Array.from({ length: count }, (_: unknown, index: number): string => `session-${index}`);
  const pending = new PendingChanges();

  pending.add({ kind: "sessions", sessionIds });

  expect(pending.take()).toBe(
    `event: sessions\ndata: ${JSON.stringify({ sessionIds: named ? sessionIds : null })}\n\n`,
  );
});

test("sessions that come after too many stay unnamed until they are told", (): void => {
  const pending = new PendingChanges();
  pending.add({
    kind: "sessions",
    sessionIds: Array.from({ length: 101 }, (_: unknown, index: number): string => `${index}`),
  });
  pending.add({ kind: "sessions", sessionIds: ["a"] });

  const first: string = pending.take();
  pending.add({ kind: "sessions", sessionIds: ["a"] });

  expect(first).toBe('event: sessions\ndata: {"sessionIds":null}\n\n');
  expect(pending.take()).toBe('event: sessions\ndata: {"sessionIds":["a"]}\n\n');
});

test("an ID with a line break stays inside its event", (): void => {
  const pending = new PendingChanges();

  pending.add({ kind: "sessions", sessionIds: ["a\n\nevent: running"] });

  expect(pending.take()).toBe('event: sessions\ndata: {"sessionIds":["a\\n\\nevent: running"]}\n\n');
});
