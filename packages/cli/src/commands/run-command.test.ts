import { afterEach, expect, Mock, test, vi } from "vitest";

import { Finding, FoundServer } from "../running-server";
import {
  aRunningServer,
  HOME_FOLDER,
  MadeUpServers,
  MadeUpSurroundings,
  SERVER_FILE,
} from "./made-up-surroundings.test-helper";
import { runCommand } from "./run-command";
import { ServerHealth } from "@claude-lens/contract";
import { LONGEST_STOP_IN_MILLISECONDS, ServerFile } from "@claude-lens/server";

const SILENT: Finding = { state: "silent", file: SERVER_FILE };
const SILENCE: string =
  "A claude-lens server was started on 2026-01-05 09:05 as process 4711, but it does not answer. " +
  "It may still be starting or stopping, so try again in a moment. " +
  "If it stays silent, look at that process before you end it yourself.";
const OTHER_BUILD =
  "9f31c2ab77e0, but the one on this disk is 0123456789ab. Stop claude-lens and start it again to run it.";

afterEach((): void => {
  vi.restoreAllMocks();
});

test("the usage is shown on request, which is no mistake", async (): Promise<void> => {
  const surroundings = new MadeUpSurroundings();

  const code: number = await runCommand(["--help"], surroundings);

  expect(surroundings.lines).toEqual([["say", expect.stringMatching(/^Usage: claude-lens <command>\n/)]]);
  expect(code).toBe(0);
});

test("the usage names the short word for help and the file that sets the port for every start", async (): Promise<void> => {
  const surroundings = new MadeUpSurroundings();

  await runCommand(["--help"], surroundings);

  const usage: string = surroundings.lines.flat().join("\n");
  expect(usage).toContain("  -h, --help ");
  expect(usage).toMatch(/--port <port> .* settings\.json in the folder \.claude-lens\s+of your home folder/);
});

test.each<[string, string[], RegExp]>([
  ["no command", [], /^Usage: claude-lens <command>\n/],
  ["an unknown one", ["restart"], /^claude-lens does not understand "restart"\.\n\nUsage: /],
])(
  "the usage is shown for %s, which is a wrong use",
  async (_name: string, words: string[], text: RegExp): Promise<void> => {
    const surroundings = new MadeUpSurroundings();

    const code: number = await runCommand(words, surroundings);

    expect(surroundings.lines).toEqual([["warn", expect.stringMatching(text)]]);
    expect(code).toBe(2);
  },
);

test.each<[string, Finding, string[], number | undefined]>([
  ["on the port of the settings when none is there", { state: "absent" }, ["start"], undefined],
  ["on the port that is named", { state: "absent" }, ["start", "--port", "0"], 0],
  ["when one is silent, because only the lock decides whether another may start", SILENT, ["start"], undefined],
])(
  "a start runs the server %s",
  async (_name: string, finding: Finding, words: string[], port: number | undefined): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(finding));

    const code: number = await runCommand(words, surroundings);

    expect(surroundings.runServer).toHaveBeenCalledExactlyOnceWith(HOME_FOLDER, { port });
    expect(surroundings.serverFiles).toEqual(["/home/ada/.claude-lens/server.json"]);
    expect(surroundings.lines).toEqual([]);
    expect(code).toBe(0);
  },
);

test.each<[string, Partial<ServerHealth>, string[]]>([
  ["the same build", {}, []],
  ["another build", { build: "9f31c2ab77e0" }, [`It runs the build ${OTHER_BUILD}`]],
])(
  "a start is refused when a server with %s runs",
  async (_name: string, health: Partial<ServerHealth>, more: string[]): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(aRunningServer(health)));

    const code: number = await runCommand(["start"], surroundings);

    expect(surroundings.lines).toEqual(
      ["claude-lens already runs on http://127.0.0.1:4000 (process 4711, since 2026-01-05 09:05).", ...more].map(
        (line: string): string[] => ["warn", line],
      ),
    );
    expect(surroundings.runServer).not.toHaveBeenCalled();
    expect(code).toBe(1);
  },
);

test.each<[string[], "say" | "warn"]>([
  [["start"], "warn"],
  [["start", "--detached"], "say"],
])(
  "a server that already runs is told by %j also when the build on the disk cannot be read",
  async (words: string[], kind: "say" | "warn"): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(aRunningServer()));
    vi.spyOn(surroundings, "buildIdOnDisk").mockImplementation((): never => {
      throw new TypeError("SECRET");
    });

    const code: number = await runCommand(words, surroundings);

    expect(surroundings.lines).toEqual([
      [kind, "claude-lens already runs on http://127.0.0.1:4000 (process 4711, since 2026-01-05 09:05)."],
      ["warn", expect.stringMatching(/^claude-lens start has failed\.\nTypeError: <withheld>\n/)],
    ]);
    expect(code).toBe(1);
  },
);

test.each<[string, Partial<ServerHealth>, string, string]>([
  ["the build of this disk", {}, "0123456789ab, the one on this disk", "ready"],
  ["another build", { build: "9f31c2ab77e0" }, OTHER_BUILD, "ready"],
  [
    "no build and no web app",
    { build: null, webApp: "missing" },
    "none, but the one on this disk is 0123456789ab. Stop claude-lens and start it again to run it.",
    "missing. Stop claude-lens, run npm run build, and start it again.",
  ],
])(
  "the status of a server with %s",
  async (_name: string, health: Partial<ServerHealth>, build: string, webApp: string): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(aRunningServer(health)));

    const code: number = await runCommand(["status"], surroundings);

    expect(surroundings.lines).toEqual([
      [
        "say",
        [
          "claude-lens runs on http://127.0.0.1:4000",
          "  Started   2026-01-05 09:05, process 4711",
          `  Build     ${build}`,
          `  Web app   ${webApp}`,
          "  Files     /home/ada/.claude-lens",
          "  Log       /home/ada/.claude-lens/server.log, if it was started in the background",
        ].join("\n"),
      ],
    ]);
    expect(code).toBe(0);
  },
);

test.each<[string, string, Finding, [string, string], number]>([
  ["status", "is not there", { state: "absent" }, ["say", "claude-lens does not run."], 1],
  ["status", "is silent", SILENT, ["warn", SILENCE], 1],
  [
    "open",
    "is not there",
    { state: "absent" },
    ["warn", "claude-lens does not run. Start it with claude-lens start --detached."],
    1,
  ],
  ["open", "is silent", SILENT, ["warn", `${SILENCE} No page was opened.`], 1],
  ["stop", "is not there", { state: "absent" }, ["say", "claude-lens does not run."], 0],
  ["stop", "is silent", SILENT, ["warn", `${SILENCE} It was not asked to stop.`], 1],
])(
  "claude-lens %s tells of a server that %s",
  async (
    command: string,
    _name: string,
    finding: Finding,
    line: [string, string],
    expectedCode: number,
  ): Promise<void> => {
    const surroundings = new MadeUpSurroundings(new MadeUpServers(finding));

    const code: number = await runCommand([command], surroundings);

    expect(surroundings.lines).toEqual([line]);
    expect(surroundings.browser.open).not.toHaveBeenCalled();
    expect(code).toBe(expectedCode);
  },
);

test("a stop asks the server and waits until it has ended", async (): Promise<void> => {
  const server: FoundServer = aRunningServer();
  const servers = new MadeUpServers(server);
  servers.hasEnded.mockResolvedValueOnce(false);
  const surroundings = new MadeUpSurroundings(servers);

  const code: number = await runCommand(["stop"], surroundings);

  expect(server.askToStop).toHaveBeenCalledOnce();
  expect(servers.hasEnded.mock.calls).toEqual([[SERVER_FILE], [SERVER_FILE]]);
  expect(surroundings.lines).toEqual([["say", "claude-lens has stopped."]]);
  expect(code).toBe(0);
});

test("a stop is given up two seconds after the server gives it up itself", async (): Promise<void> => {
  const servers = new MadeUpServers(aRunningServer());
  servers.hasEnded.mockResolvedValue(false);
  const surroundings = new MadeUpSurroundings(servers);
  const begin: number = surroundings.time;

  const code: number = await runCommand(["stop"], surroundings);

  expect(surroundings.time - begin).toBe(LONGEST_STOP_IN_MILLISECONDS + 2000);
  expect(surroundings.lines).toEqual([["warn", "claude-lens did not stop in time (process 4711)."]]);
  expect(code).toBe(1);
});

test("a stop whose connection is gone looks for the server again before it asks once more", async (): Promise<void> => {
  const server: FoundServer & { askToStop: Mock } = aRunningServer();
  server.askToStop.mockResolvedValueOnce(false);
  const again: FoundServer = aRunningServer();
  const surroundings = new MadeUpSurroundings(new MadeUpServers(server, again));

  const code: number = await runCommand(["stop"], surroundings);

  expect(server.askToStop).toHaveBeenCalledOnce();
  expect(again.askToStop).toHaveBeenCalledOnce();
  expect(code).toBe(0);
});

test.each<[string, Partial<ServerFile>]>([
  ["has another process", { processId: 4712 }],
  ["has the same process ID and started later", { startedAt: new Date(2026, 0, 5, 9, 6).toISOString() }],
])(
  "a server that %s than the one that was asked is left alone",
  async (_name: string, file: Partial<ServerFile>): Promise<void> => {
    const server: FoundServer & { askToStop: Mock } = aRunningServer();
    server.askToStop.mockResolvedValue(false);
    const next: FoundServer = { ...aRunningServer(), file: { ...SERVER_FILE, ...file } };
    const servers = new MadeUpServers(server, next);
    const surroundings = new MadeUpSurroundings(servers);

    const code: number = await runCommand(["stop"], surroundings);

    expect(next.askToStop).not.toHaveBeenCalled();
    expect(servers.hasEnded.mock.calls).toEqual([[SERVER_FILE]]);
    expect(surroundings.lines).toEqual([["say", "claude-lens has stopped."]]);
    expect(code).toBe(0);
  },
);

test("a server that has ended before it could be asked has stopped", async (): Promise<void> => {
  const server: FoundServer & { askToStop: Mock } = aRunningServer();
  server.askToStop.mockResolvedValue(false);
  const surroundings = new MadeUpSurroundings(new MadeUpServers(server, { state: "absent" }));

  const code: number = await runCommand(["stop"], surroundings);

  expect(surroundings.lines).toEqual([["say", "claude-lens has stopped."]]);
  expect(code).toBe(0);
});

test.each<[string, () => string, RegExp]>([
  [
    "that a person can do something about is told in its words",
    (): string => "home/ada",
    /^claude-lens stop has failed\. The home folder has to be an absolute path, but it is "home\/ada"\.$/,
  ],
  [
    "that nobody foresaw is told without what it says",
    (): never => {
      throw new TypeError("SECRET");
    },
    /^claude-lens stop has failed\.\nTypeError: <withheld>\n {4}at (?![^]*SECRET)/,
  ],
])("an error %s", async (_name: string, homeFolder: () => string, text: RegExp): Promise<void> => {
  const surroundings = new MadeUpSurroundings();
  vi.spyOn(surroundings, "homeFolder").mockImplementation(homeFolder);

  const code: number = await runCommand(["stop"], surroundings);

  expect(surroundings.lines).toEqual([["warn", expect.stringMatching(text)]]);
  expect(code).toBe(1);
});
