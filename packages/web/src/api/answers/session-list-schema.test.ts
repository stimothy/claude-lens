import { expect, test } from "vitest";

import { aList, aSession } from "../session-list.test-helper";
import { SESSION_LIST } from "./session-list-schema";
import { SessionList } from "@claude-lens/contract";

const LIST: SessionList = aList([aSession()], "a-place");

test("a list passes as it is, with everything that can be unknown", (): void => {
  const list: SessionList = aList(
    [
      aSession({ running: "running", models: [{ id: "<withheld>", name: null }], isIncomplete: true }),
      aSession({ running: "unknown", title: null, project: null, startedAt: null, lastActiveAt: null, models: [] }),
    ],
    "a-place",
  );

  const checked: SessionList = SESSION_LIST.parse(list);

  expect(checked).toEqual(list);
});

test("what a newer server adds is left out", (): void => {
  const list: SessionList = aList([aSession()]);

  const checked: SessionList = SESSION_LIST.parse({ ...list, total: 1 });

  expect(checked).toEqual(list);
});

test.each(pathsIn(LIST))("a list without the right value at %s is refused", (path: string): void => {
  const missing: unknown = changed(path, undefined);
  const wrong: unknown = changed(path, path === "sessions.0.isIncomplete" ? 1 : true);

  expect(SESSION_LIST.safeParse(missing).success).toBe(false);
  expect(SESSION_LIST.safeParse(wrong).success).toBe(false);
});

test.each(["startedAt", "lastActiveAt"])("a list whose %s is no moment is refused", (field: string): void => {
  const list: unknown = changed(`sessions.0.${field}`, "yesterday");

  expect(SESSION_LIST.safeParse(list).success).toBe(false);
});

test("a list with an unknown name for the running state is refused", (): void => {
  const list: unknown = changed("sessions.0.running", "paused");

  expect(SESSION_LIST.safeParse(list).success).toBe(false);
});

// Every path to a value inside another one, such as "sessions.0.usage.bite".
function pathsIn(value: unknown): string[] {
  if (typeof value !== "object" || value === null) {
    return [];
  }

  return Object.entries(value).flatMap(([key, inner]: [string, unknown]): string[] => [
    ...(Array.isArray(value) ? [] : [key]),
    ...pathsIn(inner).map((path: string): string => `${key}.${path}`),
  ]);
}

function changed(path: string, value: unknown): unknown {
  // A copy, so that no test breaks the list of another one.
  const list: SessionList = structuredClone(LIST);
  const keys: string[] = path.split(".");
  const last: string | undefined = keys.pop();
  const holder: unknown = keys.reduce((inner: unknown, key: string): unknown => Reflect.get(Object(inner), key), list);
  Reflect.set(Object(holder), last ?? "", value);

  return list;
}
