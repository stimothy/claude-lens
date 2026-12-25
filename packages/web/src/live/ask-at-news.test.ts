import { expect, test } from "vitest";

import {
  DETAILS_OF_SESSIONS,
  detailsOfSession,
  EVERYTHING,
  READING_STATE_KEY,
  SERIES_OF_SESSIONS,
  seriesOfSession,
  SESSION_LISTS,
} from "../api";
import { askAtNews } from "./ask-at-news";
import { News } from "./live-updates";
import { LiveUpdatesInMemory } from "./live-updates-in-memory.test-helper";

test.each<[News, boolean, unknown[]]>([
  [
    { kind: "sessions", sessionIds: ["a", "b"] },
    false,
    [
      ["news", SESSION_LISTS],
      ["news", detailsOfSession("a")],
      ["news", seriesOfSession("a")],
      ["news", detailsOfSession("b")],
      ["news", seriesOfSession("b")],
    ],
  ],
  [
    { kind: "sessions", sessionIds: null },
    false,
    [
      ["news", SESSION_LISTS],
      ["news", DETAILS_OF_SESSIONS],
      ["news", SERIES_OF_SESSIONS],
    ],
  ],
  [
    { kind: "running" },
    false,
    [
      ["news", SESSION_LISTS],
      ["news", DETAILS_OF_SESSIONS],
    ],
  ],
  [{ kind: "reading" }, false, [["news", READING_STATE_KEY]]],
  [{ kind: "everything" }, false, [["doubt", EVERYTHING]]],
  // The gate itself knows that a hidden page does not ask at news, but a doubt always asks.
  [{ kind: "everything" }, true, []],
])("the news %j on a page that is hidden: %s", (news: News, hidden: boolean, expected: unknown[]): void => {
  const asked: unknown[] = [];
  const live = new LiveUpdatesInMemory();
  askAtNews(
    live,
    {
      askAgain: (questions: readonly unknown[]): void => void asked.push(["doubt", questions]),
      askForNews: (questions: readonly unknown[]): void => void asked.push(["news", questions]),
    },
    { hidden },
  );

  live.send(news);

  expect(asked).toEqual(expected);
});
