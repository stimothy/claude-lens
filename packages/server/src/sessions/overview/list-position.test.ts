import { expect, test } from "vitest";

import { cursorOf, ListPosition, positionOf } from "./list-position";

test.each<ListPosition>([
  { time: 1000, sessionKey: 7 },
  { time: 0, sessionKey: 1 },
  { time: -5, sessionKey: 1 },
  { time: null, sessionKey: 7 },
])("a place comes back from its text: %o", (position: ListPosition): void => {
  const cursor: string = cursorOf(position);

  expect(positionOf(cursor)).toEqual(position);
});

test.each([
  "",
  "7",
  "1000",
  "none",
  ".7",
  "1000.",
  "none.none",
  "1000.7.7",
  " 1000.7",
  "1e3.7",
  "1000.7\n",
  "9007199254740993.7",
  "7.9007199254740993",
])("a text that is no place is refused: %j", (cursor: string): void => {
  const position: ListPosition | null = positionOf(cursor);

  expect(position).toBeNull();
});
