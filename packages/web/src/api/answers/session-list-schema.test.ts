import { expect, test } from "vitest";

import { aList, aSession } from "../session-list.test-helper";
import { pathsIn, withValueAt } from "./broken-answers.test-helper";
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
  const missing: unknown = withValueAt(LIST, path, undefined);
  const wrong: unknown = withValueAt(LIST, path, path === "sessions.0.isIncomplete" ? 1 : true);

  expect(SESSION_LIST.safeParse(missing).success).toBe(false);
  expect(SESSION_LIST.safeParse(wrong).success).toBe(false);
});

test.each(["startedAt", "lastActiveAt"])("a list whose %s is no moment is refused", (field: string): void => {
  const list: unknown = withValueAt(LIST, `sessions.0.${field}`, "yesterday");

  expect(SESSION_LIST.safeParse(list).success).toBe(false);
});

test("a list with an unknown name for the running state is refused", (): void => {
  const list: unknown = withValueAt(LIST, "sessions.0.running", "paused");

  expect(SESSION_LIST.safeParse(list).success).toBe(false);
});
