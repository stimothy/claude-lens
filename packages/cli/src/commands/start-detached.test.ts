import { expect, test, vi } from "vitest";

import { BackgroundServer, LogUnusableError } from "../background";
import { Finding } from "../running-server";
import {
  aBackgroundServer,
  aRunningServer,
  HOME_FOLDER,
  MadeUpServers,
  MadeUpSurroundings,
  SERVER_FILE,
} from "./made-up-surroundings.test-helper";
import { runCommand } from "./run-command";
import { ServerHealth } from "@claude-lens/contract";
import { placesIn } from "@claude-lens/server";

const ABSENT: Finding = { state: "absent" };
const SILENT: Finding = { state: "silent", file: SERVER_FILE };
const LISTENS = "claude-lens listens on http://127.0.0.1:4000";
const LOG = "Its log: /home/ada/.claude-lens/server.log";
const STARTED = `claude-lens runs in the background on http://127.0.0.1:4000 (process 4711).\n${LOG}`;
const RUNS_ALREADY = "claude-lens already runs on http://127.0.0.1:4000 (process 4711, since 2026-01-05 09:05).";
const HAS_ENDED = `The server that was started in the background has ended (process 4711). ${LOG}`;

test.each<[string, Finding, string[], number | undefined]>([
  ["on the port of the settings", ABSENT, ["start", "--detached"], undefined],
  ["on the port that is named", ABSENT, ["start", "--detached", "--port", "4000"], 4000],
  ["also when one is silent, because only the lock decides", SILENT, ["start", "--detached"], undefined],
])(
  "a server is started in the background %s, and the command says where it answers",
  async (_name: string, finding: Finding, words: string[], port: number | undefined): Promise<void> => {
    const servers = new MadeUpServers(finding);
    const surroundings = new MadeUpSurroundings(servers);
    surroundings.startInBackground.mockResolvedValue(aBackgroundServer({ words: (): string[] => [LISTENS] }));

    const code: number = await runCommand(words, surroundings);

    expect(surroundings.startInBackground).toHaveBeenCalledExactlyOnceWith(port, placesIn(HOME_FOLDER));
    expect(servers.findProcess).toHaveBeenCalledWith(4711, 30_000);
    expect(surroundings.runServer).not.toHaveBeenCalled();
    expect(surroundings.lines).toEqual([["say", STARTED]]);
    expect(code).toBe(0);
  },
);

test("what the server warns of is told, also when it does so just after its first answer", async (): Promise<void> => {
  const servers = new MadeUpServers();
  const surroundings = new MadeUpSurroundings(servers);
  const words = (): string[] => (servers.findProcess.mock.calls.length > 1 ? [LISTENS, "The oven is hot."] : []);
  surroundings.startInBackground.mockResolvedValue(aBackgroundServer({ words }));

  const code: number = await runCommand(["start", "--detached"], surroundings);

  expect(surroundings.lines).toEqual([
    ["warn", "The oven is hot."],
    ["say", STARTED],
  ]);
  expect(code).toBe(0);
});

test.each<[string, Partial<ServerHealth>, [string, string][]]>([
  ["the same build", {}, []],
  [
    "another build",
    { build: "9f31c2ab77e0" },
    [
      [
        "warn",
        "It runs the build 9f31c2ab77e0, but the one on this disk is 0123456789ab. " +
          "Stop claude-lens and start it again to run it.",
      ],
    ],
  ],
])(
  "a server with %s that already runs is what was asked for",
  async (_name: string, health: Partial<ServerHealth>, more: [string, string][]): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(aRunningServer(health)));

    const code: number = await runCommand(["start", "--detached"], surroundings);

    expect(surroundings.startInBackground).not.toHaveBeenCalled();
    expect(surroundings.lines).toEqual([["say", RUNS_ALREADY], ...more]);
    expect(code).toBe(0);
  },
);

test.each<[string, Finding, [string, string][], number]>([
  [
    "its own words",
    ABSENT,
    [
      ["warn", "claude-lens cannot start. The port is taken."],
      ["warn", HAS_ENDED],
    ],
    1,
  ],
  [
    "its own words and those of a server that is silent",
    SILENT,
    [
      ["warn", "claude-lens cannot start. The port is taken."],
      ["warn", expect.stringMatching(/^A claude-lens server was started on 2026-01-05 09:05 as process 4711, but/)],
      ["warn", HAS_ENDED],
    ],
    1,
  ],
  ["nothing but the other server, when one was started at the same time", aRunningServer(), [["say", RUNS_ALREADY]], 0],
])(
  "a start that is refused is told with %s",
  async (_name: string, found: Finding, lines: [string, string][], expectedCode: number): Promise<void> => {
    const servers = new MadeUpServers(ABSENT, found);
    servers.findProcess.mockResolvedValue(ABSENT);
    const surroundings = new MadeUpSurroundings(servers);
    const hasEnded: BackgroundServer["hasEnded"] = vi.fn((): boolean => true).mockReturnValueOnce(false);
    const words = (): string[] => ["claude-lens cannot start. The port is taken."];
    surroundings.startInBackground.mockResolvedValue(aBackgroundServer({ hasEnded, words }));

    const code: number = await runCommand(["start", "--detached"], surroundings);

    expect(surroundings.lines).toEqual(lines);
    expect(servers.findProcess).toHaveBeenCalledTimes(2);
    expect(code).toBe(expectedCode);
  },
);

test("a refused start of which the log says nothing is told as such, with the way to see the reason", async (): Promise<void> => {
  const servers = new MadeUpServers();
  servers.findProcess.mockResolvedValue(ABSENT);
  const surroundings = new MadeUpSurroundings(servers);
  surroundings.startInBackground.mockResolvedValue(
    aBackgroundServer({ hasEnded: (): boolean => true, words: (): string[] => [] }),
  );

  const code: number = await runCommand(["start", "--detached"], surroundings);

  expect(surroundings.lines).toEqual([
    ["warn", HAS_ENDED],
    ["warn", "The log does not say why. claude-lens start may show it in this terminal."],
  ]);
  expect(code).toBe(1);
});

test("a server that ends after its first answer does not run", async (): Promise<void> => {
  const servers = new MadeUpServers();
  servers.findProcess.mockResolvedValue(ABSENT).mockResolvedValueOnce(aRunningServer());
  const surroundings = new MadeUpSurroundings(servers);
  const hasEnded = (): boolean => servers.findProcess.mock.calls.length > 1;
  const words = (): string[] => [LISTENS, "claude-lens ends because something went wrong."];
  surroundings.startInBackground.mockResolvedValue(aBackgroundServer({ hasEnded, words }));

  const code: number = await runCommand(["start", "--detached"], surroundings);

  expect(surroundings.lines).toEqual([
    ["warn", LISTENS],
    ["warn", "claude-lens ends because something went wrong."],
    ["warn", HAS_ENDED],
  ]);
  expect(code).toBe(1);
});

test.each<[string, Finding[], number[]]>([
  ["gives no answer", [], [30_000, 19_950, 9900]],
  ["answers only once", [SILENT, aRunningServer()], [30_000, 19_950, 9950]],
])(
  "a server that %s is no longer waited for after thirty seconds, and goes on",
  async (_name: string, findings: Finding[], expectedWaits: number[]): Promise<void> => {
    const servers = new MadeUpServers();
    const surroundings = new MadeUpSurroundings(servers);
    const begin: number = surroundings.time;
    const waits: number[] = [];
    servers.findProcess.mockImplementation((_processId: number, longestAnswer: number): Promise<Finding> => {
      waits.push(longestAnswer);
      // Every answer, and the wait for one that never comes, takes as long as the usual limit allows.
      surroundings.time += Math.min(10_000, longestAnswer);

      return Promise.resolve(findings[waits.length - 1] ?? SILENT);
    });

    const code: number = await runCommand(["start", "--detached"], surroundings);

    expect(waits).toEqual(expectedWaits);
    expect(surroundings.time - begin).toBe(30_000 + 50);
    expect(surroundings.lines).toEqual([
      ["warn", `claude-lens still starts (process 4711). claude-lens status tells when it is ready.\n${LOG}`],
    ]);
    expect(code).toBe(1);
  },
);

test.each<[string, Error, RegExp]>([
  [
    "a log that cannot be opened",
    new LogUnusableError(Object.assign(new Error("SECRET"), { code: "EACCES" })),
    /^claude-lens cannot start in the background, because \/home\/ada\/\.claude-lens\/server\.log cannot be opened\.\nError \(code EACCES\): <withheld>\n/,
  ],
  ["any other error", new TypeError("SECRET"), /^claude-lens start has failed\.\nTypeError: <withheld>\n/],
])(
  "%s keeps the server from starting and is told",
  async (_name: string, error: Error, text: RegExp): Promise<void> => {
    const surroundings = new MadeUpSurroundings();
    surroundings.startInBackground.mockRejectedValue(error);

    const code: number = await runCommand(["start", "--detached"], surroundings);

    expect(surroundings.lines).toEqual([["warn", expect.stringMatching(text)]]);
    expect(code).toBe(1);
  },
);
