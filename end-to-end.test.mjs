// Tests what the tests of the whole flow rest on, without a browser and without a build: that no server is left when one of
// them ends, that their proxy hears what is asked of it, and that only a stream of events counts as one.

import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { text } from "node:stream/consumers";
import { setTimeout as wait } from "node:timers/promises";
import { URL } from "node:url";
import { expect, test } from "vitest";

import { OpenStreams } from "./end-to-end/open-streams.test-helper.ts";
import { RunningCommand } from "./end-to-end/running-command.test-helper.ts";
import { SilentProxy } from "./end-to-end/silent-proxy.test-helper.ts";
import config from "./playwright.config.mjs";

const RUNNER = join(import.meta.dirname, "node_modules/@playwright/test/cli.js");
const HELPER = join(import.meta.dirname, "end-to-end/whole-flow.test-helper");
const CONFIG = join(import.meta.dirname, "playwright.config.mjs");
// Only guards against a program that hangs, far longer than any of them takes on a very busy machine.
const LONGEST_RUN_IN_MILLISECONDS = 120_000;
const LONGEST_END_IN_MILLISECONDS = 60_000;
const PAUSE_IN_MILLISECONDS = 50;

const SAYS_ADDRESS = 'console.log("claude-lens listens on http://127.0.0.1:4000");';
// Stands in for the command claude-lens. It ends by itself after two minutes, so that none is left for good when the
// clean-up is wrong.
const COMMAND = `import { appendFileSync } from "node:fs";
import { homedir } from "node:os";
const told = {
  processId: process.pid,
  testProcessId: process.ppid,
  homeFolder: homedir(),
  variables: Object.keys(process.env),
};
appendFileSync(import.meta.dirname + "/servers", JSON.stringify(told) + "\\n");
setTimeout(() => {}, 120_000);
${SAYS_ADDRESS}
`;
const FAILS = 'throw new Error("The oven is cold.");';
const ENDS_ITS_PROCESS = "process.exit(1);";
const GOES_ON = `writeFileSync(join(__dirname, "goes-on"), "");
  await new Promise(() => undefined);`;

// The runs start here and not in a test, because a test has a time limit that a busy machine can exceed.
const [failed, exited, ...interrupted] = await Promise.all([
  runFlow(FAILS),
  runFlow(ENDS_ITS_PROCESS),
  ...["SIGINT", "SIGTERM", "SIGHUP", "SIGKILL"].map((signal) => runFlow(GOES_ON, signal)),
]);
const spoken = await Promise.all([
  hear(SAYS_ADDRESS),
  hear(`console.error("This is an old build."); ${SAYS_ADDRESS}`),
  hear('process.stdout.write("The oven is on."); process.exitCode = 1;'),
  // Written at once, so that no part of it can come later than the test looks.
  hear('process.stdout.write("claude-lens listens on http://127.0.0.1:4000\\nThe oven is on.\\n");'),
]);

test("a flow that fails leaves no server and no folder, and tells what the servers wrote", () => {
  expect(failed).toEqual({
    code: 1,
    words: expect.stringMatching(/Server 1 wrote:\nclaude-lens listens on .*\n\nServer 2 wrote:\nclaude-lens listens/),
    servers: [expect.objectContaining({ isAlive: false }), expect.objectContaining({ isAlive: false })],
    leftFolders: [],
  });
  expect(failed.words).toContain("The oven is cold.");
});

test.each([
  ["the end of its own process", exited],
  ["Ctrl and C", interrupted[0]],
  ["SIGTERM", interrupted[1]],
  ["the end of its terminal", interrupted[2]],
  ["the sudden end of its runner", interrupted[3]],
])("a flow that is cut off by %s leaves no server and no folder", (_, { servers, leftFolders }) => {
  expect(servers.map(({ isAlive }) => isAlive)).toEqual([false, false]);
  expect(leftFolders).toEqual([]);
});

test("a server gets a home folder of the test, and nothing of the environment that could lead it elsewhere", () => {
  const [{ homeFolder, variables }] = failed.servers;

  expect(homeFolder).toContain("claude-lens-end-to-end-");
  // macOS adds a variable of its own to every program.
  expect(variables.filter((name) => !name.startsWith("__CF")).sort()).toEqual(
    ["HOME", "HTTPS_PROXY", "HTTP_PROXY", "NODE_USE_ENV_PROXY", "NO_PROXY", "PATH", "TMPDIR", "USERPROFILE"].sort(),
  );
});

test("a command that says its address is taken at its word", () => {
  expect(spoken[0]).toEqual({ address: "http://127.0.0.1:4000" });
});

test.each([
  ["warns of an old build", spoken[1], "This is an old build."],
  ["ends without an address", spoken[2], "The oven is on."],
  ["says more than its address", spoken[3], "claude-lens listens on http://127.0.0.1:4000\nThe oven is on."],
])("a command that %s fails the flow, with its own words", (_, { error }, words) => {
  expect(error.message).toContain(`claude-lens did not only write its address:\n${words}`);
});

test("the proxy notes what is asked of it, answers nothing and tells each request once", async () => {
  const proxy = new SilentProxy();
  const port = Number(new URL(await proxy.address()).port);

  const answers = [await askOf(port), await askOf(port)];

  expect(answers).toEqual(["", ""]);
  expect(proxy.takeRequests()).toEqual(["GET http://outside.invalid/ HTTP/1.1"]);
  expect(proxy.takeRequests()).toEqual([]);
});

test("only a stream of events that is still open in an open page counts as an open stream", () => {
  const context = new EventEmitter();
  const streams = new OpenStreams(context);
  const [leads, waits, ended, failed, closed] = [false, false, false, false, true].map((isClosed) => ({
    isClosed: () => isClosed,
  }));
  const ask = (page, path) => {
    const request = { url: () => `http://127.0.0.1:4000${path}`, frame: () => ({ page: () => page }) };
    context.emit("request", request);

    return request;
  };

  ask(leads, "/api/events");
  // A request that is slow to be answered is pending just like a stream.
  ask(waits, "/api/sessions");
  ask(closed, "/api/events");
  context.emit("requestfinished", ask(ended, "/api/events"));
  context.emit("requestfailed", ask(failed, "/api/events"));

  expect(streams.pages()).toEqual([leads]);
  expect(streams.pages()[0]).toBe(leads);
});

test("no flow runs again after a failure, and none runs alone", () => {
  expect(config).toMatchObject({ retries: 0, forbidOnly: true });
});

test("the runner and the browser come from the same version of Playwright", () => {
  const { devDependencies } = JSON.parse(readFileSync(join(import.meta.dirname, "package.json"), "utf8"));

  expect(devDependencies["@playwright/test"]).toBe(devDependencies.playwright);
});

/** Starts a made-up command and tells which address it has said, or why it has none. */
async function hear(code) {
  const homeFolder = mkdtempSync(join(tmpdir(), "claude-lens-end-to-end-test-"));
  const file = join(homeFolder, "command.mjs");
  writeFileSync(file, `setTimeout(() => {}, 1000); ${code}`);
  const command = new RunningCommand({ file, homeFolder, port: 0, proxyAddress: "http://127.0.0.1:9" });
  try {
    await Promise.race([
      command.hasSpoken(),
      wait(LONGEST_END_IN_MILLISECONDS, undefined, { ref: false }).then(() => {
        throw new Error("The flow still waits for the command.");
      }),
    ]);

    return { address: command.address };
  } catch (error) {
    return { error };
  } finally {
    command.kill();
    await command.ended;
    rmSync(homeFolder, { recursive: true });
  }
}

/** Asks a proxy for a page and tells all that it answers. */
async function askOf(port) {
  const socket = connect(port, "127.0.0.1");
  socket.write("GET http://outside.invalid/ HTTP/1.1\r\nHost: outside.invalid\r\n\r\n");

  return text(socket);
}

/**
 * Runs a flow that starts the made-up command twice and then fails or goes on. A signal, if there is one, is sent to the
 * runner once both servers run. Tells how it ended, and what is left of it.
 */
async function runFlow(ending, signal) {
  const folder = mkdtempSync(join(tmpdir(), "claude-lens-end-to-end-test-"));
  const temporaryFolder = join(folder, "temporary");
  let runner;
  try {
    mkdirSync(temporaryFolder);
    writeFlow(folder, ending);
    runner = spawn(process.execPath, [RUNNER, "test", "--config", join(folder, "playwright.config.mjs")], {
      env: { ...process.env, TMPDIR: temporaryFolder, CLAUDE_CONFIG_DIR: "/elsewhere" },
      stdio: ["ignore", "pipe", "inherit"],
      timeout: LONGEST_RUN_IN_MILLISECONDS,
      killSignal: "SIGKILL",
    });
    const words = text(runner.stdout);
    const closed = once(runner, "close");
    if (signal !== undefined) {
      await waitUntil(() => existsSync(join(folder, "goes-on")) || runner.exitCode !== null);
      runner.kill(signal);
    }
    const [code] = await closed;
    const leftFolders = () => readdirSync(temporaryFolder).filter((name) => name.startsWith("claude-lens-"));
    // A runner that ends at once leaves the clean-up to the process of the test. That one goes on for a moment, and writes
    // into the folder as its last act, so the folder can be removed only after its end.
    await waitUntil(() => leftFolders().length === 0 && programsOf(folder).length === 0);

    return { code, words: await words, servers: serversOf(folder), leftFolders: leftFolders() };
  } finally {
    runner?.kill("SIGKILL");
    programsOf(folder).forEach((processId) => process.kill(processId, "SIGKILL"));
    rmSync(folder, { recursive: true });
  }
}

function writeFlow(folder, ending) {
  const files = {
    "command.mjs": COMMAND,
    "playwright.config.mjs": `import config from ${JSON.stringify(CONFIG)};
export default {
  ...config,
  testDir: import.meta.dirname,
  outputDir: import.meta.dirname + "/results",
  use: { ...config.use, commandFile: import.meta.dirname + "/command.mjs" },
};
`,
    "made-up.end-to-end.test.ts": `import { writeFileSync } from "node:fs";
import { join } from "node:path";
import { test } from ${JSON.stringify(HELPER)};
test("a made-up flow", async ({ home }) => {
  await home.start();
  await home.start();
  ${ending}
});
`,
  };
  Object.entries(files).forEach(([name, content]) => writeFileSync(join(folder, name), content));
}

/** Tells of each server that was started in the folder what it said of itself, and whether it still runs. */
function serversOf(folder) {
  const file = join(folder, "servers");
  const lines = existsSync(file) ? readFileSync(file, "utf8").trim().split("\n") : [];

  return lines.map((line) => {
    const server = JSON.parse(line);

    return { ...server, isAlive: isAlive(server.processId) };
  });
}

/** The servers that were started in the folder and the processes of the tests that started them, as far as they still run. */
function programsOf(folder) {
  const programs = serversOf(folder).flatMap(({ processId, testProcessId }) => [processId, testProcessId]);

  return [...new Set(programs)].filter(isAlive);
}

function isAlive(processId) {
  try {
    return process.kill(processId, 0);
  } catch {
    // The system knows no such process.
    return false;
  }
}

/** Waits until something holds, or for as long as it may take. */
async function waitUntil(holds) {
  const end = Date.now() + LONGEST_END_IN_MILLISECONDS;
  while (!holds() && Date.now() < end) {
    await wait(PAUSE_IN_MILLISECONDS);
  }
}
