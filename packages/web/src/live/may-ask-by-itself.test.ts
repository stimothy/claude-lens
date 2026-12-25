import { expect, test } from "vitest";

import { Connection } from "./live-updates";
import { mayAskByItself } from "./may-ask-by-itself";

test.each<[string, boolean, Connection, boolean]>([
  ["has just begun", false, "connecting", true],
  ["hears of every change", false, "open", true],
  ["has lost the server", false, "lost", false],
  ["knows that the server was stopped", false, "stopped", false],
  ["is seen by nobody", true, "open", false],
])("a page that %s", (_: string, hidden: boolean, connection: Connection, expected: boolean): void => {
  const mayAsk: boolean = mayAskByItself({ hidden }, { connection });

  expect(mayAsk).toBe(expected);
});
