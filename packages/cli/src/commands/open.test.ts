import { expect, test } from "vitest";

import { BrowserNotOpenedError } from "../browser";
import { aRunningServer, MadeUpServers, MadeUpSurroundings } from "./made-up-surroundings.test-helper";
import { runCommand } from "./run-command";
import { ServerHealth } from "@claude-lens/contract";

const OPENS = "claude-lens opens http://127.0.0.1:4000 in your browser.";
const OTHER_BUILD: string =
  "It runs the build 9f31c2ab77e0, but the one on this disk is 0123456789ab. " +
  "Stop claude-lens and start it again to run it.";

test.each<[string, Partial<ServerHealth>, [string, string][]]>([
  ["the build of this disk", {}, []],
  ["another build", { build: "9f31c2ab77e0" }, [["warn", OTHER_BUILD]]],
])(
  "the page of a server with %s is opened, and its address is told",
  async (_name: string, health: Partial<ServerHealth>, warnings: [string, string][]): Promise<void> => {
    const surroundings: MadeUpSurroundings = surroundingsWith(health);

    const code: number = await runCommand(["open"], surroundings);

    expect(surroundings.browser.open.mock.calls).toEqual([["http://127.0.0.1:4000"]]);
    expect(surroundings.lines).toEqual([...warnings, ["say", OPENS]]);
    expect(code).toBe(0);
  },
);

test("nothing is opened when the server has no web app, because its page would only say the same", async (): Promise<void> => {
  const surroundings: MadeUpSurroundings = surroundingsWith({ webApp: "missing" });

  const code: number = await runCommand(["open"], surroundings);

  expect(surroundings.browser.open).not.toHaveBeenCalled();
  expect(surroundings.lines).toEqual([
    [
      "warn",
      "The web app is not built, so there is no page to open. Stop claude-lens, run npm run build, and start it again.",
    ],
  ]);
  expect(code).toBe(1);
});

test("a browser that cannot be opened is told with the address", async (): Promise<void> => {
  const surroundings: MadeUpSurroundings = surroundingsWith({});
  surroundings.browser.open.mockRejectedValue(new BrowserNotOpenedError());

  const code: number = await runCommand(["open"], surroundings);

  expect(surroundings.lines).toEqual([
    ["say", OPENS],
    ["warn", "The browser could not be opened. Open http://127.0.0.1:4000 yourself."],
  ]);
  expect(code).toBe(1);
});

test("an error that nobody foresaw is not taken for a browser that cannot be opened", async (): Promise<void> => {
  const surroundings: MadeUpSurroundings = surroundingsWith({});
  surroundings.browser.open.mockRejectedValue(new TypeError("SECRET"));

  const code: number = await runCommand(["open"], surroundings);

  expect(surroundings.lines).toEqual([
    ["say", OPENS],
    ["warn", expect.stringMatching(/^claude-lens open has failed\.\nTypeError: <withheld>\n/)],
  ]);
  expect(code).toBe(1);
});

function surroundingsWith(health: Partial<ServerHealth>): MadeUpSurroundings {
  return new MadeUpSurroundings(new MadeUpServers(aRunningServer(health)));
}
