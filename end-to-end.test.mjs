// Tests what the tests of the whole flow rest on, without a browser and without a build: that no server is left when one of
// them ends, that their proxy hears what is asked of it, also by a server, that only a stream of events counts as one, and
// that nothing that goes wrong late is missed.

import { spawn } from "node:child_process";
import { EventEmitter, once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { connect } from "node:net";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { text } from "node:stream/consumers";
import { clearTimeout, setTimeout } from "node:timers";
import { setImmediate as lookLater, setTimeout as wait } from "node:timers/promises";
import { URL } from "node:url";
import { expect, test, vi } from "vitest";

import { OpenStreams } from "./end-to-end/open-streams.test-helper.ts";
import { RunningCommand } from "./end-to-end/running-command.test-helper.ts";
import { SilentProxy } from "./end-to-end/silent-proxy.test-helper.ts";
import { TemporaryHome } from "./end-to-end/temporary-home.test-helper.ts";
import { WatchedPages } from "./end-to-end/watched-pages.test-helper.ts";
import config from "./playwright.config.mjs";

const RUNNER = join(import.meta.dirname, "node_modules/@playwright/test/cli.js");
const HELPER = join(import.meta.dirname, "end-to-end/whole-flow.test-helper");
const CONFIG = join(import.meta.dirname, "playwright.config.mjs");
// Only guards against a program that hangs. No test rests on it: whatever a program does is waited for until it happens or
// the program ends, because a busy machine can make every one of them slow.
const LONGEST_RUN_IN_MILLISECONDS = 600_000;
// A clean-up that is broken shows only by what is still there after a while.
const LONGEST_CLEAN_UP_IN_MILLISECONDS = 60_000;
const PAUSE_IN_MILLISECONDS = 50;

const SAYS_ADDRESS = 'console.log("claude-lens listens on http://127.0.0.1:4000");';
// A server that is started with it says more than its address, a moment later. No server listens on any port.
const PORT_OF_THE_TALKATIVE = 1;
// A server that is started with it asks an address of this computer, which its proxy hears. No name, so that nothing leaves
// the computer when the proxy is not used.
const PORT_OF_THE_CURIOUS = 2;
// Stands in for the command claude-lens. It ends by itself after two minutes, so that none is left for good when the
// clean-up is wrong.
const COMMAND = `import { appendFileSync } from "node:fs";
import { request } from "node:http";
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
if (process.argv.includes("${PORT_OF_THE_TALKATIVE}")) {
  setTimeout(() => {
    console.log("The oven is on.");
    appendFileSync(import.meta.dirname + "/said-more", "");
  }, 100);
}
if (process.argv.includes("${PORT_OF_THE_CURIOUS}")) {
  // The proxy hangs up once it has noted the request. Not fetch, which would ask again and again and never give up.
  const hasAsked = () => appendFileSync(import.meta.dirname + "/has-asked", "");
  request("http://127.0.0.1:2/dough").on("error", hasAsked).end();
}
`;
// Holds the process until the server has said more, so that the process has read nothing of it when the flow has passed.
// It ends after the two minutes of the server at the latest, because a server that is interrupted may never say more.
const PASSES_TOO_EARLY = `await home.start(${PORT_OF_THE_TALKATIVE});
  const end = Date.now() + 120_000;
  while (!existsSync(join(__dirname, "said-more")) && Date.now() < end) {}`;
// Nothing else looks at the proxy of a flow without a page, so only the look after the end of the servers can find this.
const PASSES_AFTER_A_REQUEST = `await home.start(${PORT_OF_THE_CURIOUS});
  while (!existsSync(join(__dirname, "has-asked"))) {
    await new Promise((resolve) => setImmediate(resolve));
  }`;
const FAILS = 'throw new Error("The oven is cold.");';
const ENDS_ITS_PROCESS = "process.exit(1);";
// The clean-up runs beside a flow that is interrupted, and nothing stops the flow. This one then makes its folder again.
const GOES_ON = `writeFileSync(join(__dirname, "goes-on"), "");
  while (existsSync(home.folder)) {
    await new Promise((resolve) => setImmediate(resolve));
  }
  mkdirSync(home.folder);
  await new Promise(() => undefined);`;

// The runs start here and not in a test, because a test has a time limit that a busy machine can exceed.
const [failed, passedTooEarly, passedAfterARequest, exited, ...interrupted] = await allDone([
  runFlow(FAILS),
  runFlow(PASSES_TOO_EARLY),
  runFlow(PASSES_AFTER_A_REQUEST),
  runFlow(ENDS_ITS_PROCESS),
  ...["SIGINT", "SIGTERM", "SIGHUP", "SIGKILL"].map((signal) => runFlow(GOES_ON, signal)),
]);
const spoken = await allDone([
  hear(SAYS_ADDRESS),
  // Written to one stream and at once, because nothing tells which of two streams is read first.
  hear('process.stderr.write("This is an old build.\\nclaude-lens listens on http://127.0.0.1:4000\\n");'),
  hear('process.stdout.write("The oven is on."); process.exitCode = 1;'),
  // Written at once, so that no part of it can come later than the test looks.
  hear('process.stdout.write("claude-lens listens on http://127.0.0.1:4000\\nThe oven is on.\\n");'),
]);
const [askedPlainly, askedSecurely, endOfSilentCommands] = await allDone([
  whoHears("http"),
  whoHears("https"),
  leaveSilentCommand(),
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

test("a flow fails when a server says more than its address at the very end, and still leaves nothing", () => {
  expect(passedTooEarly).toMatchObject({ code: 1, leftFolders: [] });
  expect(passedTooEarly.words).toContain("claude-lens did not only write its address:");
  expect(passedTooEarly.words).toContain("The oven is on.");
  expect(passedTooEarly.servers.map(({ isAlive }) => isAlive)).toEqual([false, false, false]);
});

test("a flow fails when a server has asked another address, also without a page, and still leaves nothing", () => {
  expect(passedAfterARequest).toMatchObject({ code: 1, leftFolders: [] });
  expect(passedAfterARequest.words).toContain("requests to elsewhere at the end of the servers");
  expect(passedAfterARequest.words).toContain("http://127.0.0.1:2/dough");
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

test("a command that never says anything is ended too", () => {
  // Without a code, because a signal ended it.
  expect(endOfSilentCommands).toEqual([null]);
});

test.each([
  ["http", askedPlainly],
  ["https", askedSecurely],
])("what a server asks of an %s address goes to the proxy and not to the address", (_, { address, proxy, target }) => {
  expect(proxy).toEqual([expect.stringContaining(address)]);
  expect(target).toEqual([]);
});

test("the proxy notes what is asked of it, answers nothing and tells each request once", async () => {
  const proxy = new SilentProxy();
  const port = Number(new URL(await proxy.address()).port);

  const answers = [await askOf(port), await askOf(port)];

  expect(answers).toEqual(["", ""]);
  expect(proxy.takeRequests()).toEqual(["GET http://outside.invalid/ HTTP/1.1"]);
  expect(proxy.takeRequests()).toEqual([]);
});

test("a stream of events counts from its request to its end, and is open once the server has answered it", () => {
  const { context, streams, pages, ask, answer } = madeUpStreams();
  const [leads, waits, isRefused, ended, failedPage] = pages;

  answer(ask(leads, "/api/events"));
  ask(waits, "/api/events");
  answer(ask(isRefused, "/api/events"), 503);
  context.emit("requestfinished", answer(ask(ended, "/api/events")));
  context.emit("requestfailed", ask(failedPage, "/api/events"));

  expect(streams.pages()).toEqual([leads, waits, isRefused]);
  expect(streams.openPages()).toEqual([leads]);
});

test("a page is not named as the leader before the server has answered its stream", async () => {
  const { context, streams, pages, ask, answer } = madeUpStreams();
  const [pending, leads] = pages;
  const request = ask(pending, "/api/events");

  const leader = await leaderAfter(streams, () => {
    context.emit("requestfailed", request);
    answer(ask(leads, "/api/events"));
  });

  expect(leader).toBe(leads);
});

test("no page is named as the leader while another one waits for its stream", async () => {
  const { context, streams, pages, ask, answer } = madeUpStreams();
  const [leaves, follows] = pages;
  const ending = answer(ask(leaves, "/api/events"));
  const pending = ask(follows, "/api/events");

  const leader = await leaderAfter(streams, () => {
    context.emit("requestfinished", ending);
    answer(pending);
  });

  expect(leader).toBe(follows);
});

test("neither another request nor the stream of a closed page counts as a stream", () => {
  const { streams, pages, ask, answer } = madeUpStreams();
  const [page, closed] = pages;

  // A request that is slow to be answered is pending just like a stream.
  answer(ask(page, "/api/sessions"));
  answer(ask(closed, "/api/events"));
  closed.isClosed = () => true;

  expect(streams.pages()).toEqual([]);
  expect(streams.openPages()).toEqual([]);
});

test.each([
  [
    "meets an error",
    ({ context }) => context.emit("weberror", { error: () => new Error("The dough is gone.") }),
    "gone",
  ],
  [
    "asks elsewhere",
    ({ context }) => context.emit("request", { url: () => "http://127.0.0.1:1/dough" }),
    "127.0.0.1:1",
  ],
])("a page that %s while the pages are looked at has a fault", async (_, goWrong, words) => {
  const context = madeUpContext();
  const pages = await WatchedPages.of(context);
  context.whenLookedAt = () => goWrong({ context });

  await expect(pages.expectNoFault(["http://127.0.0.1:4000"])).rejects.toThrow(words);
});

test("no flow runs again after a failure, and none runs alone", () => {
  expect(config).toMatchObject({ retries: 0, forbidOnly: true });
});

test("the runner and the browser come from the same version of Playwright", () => {
  const { devDependencies } = JSON.parse(readFileSync(join(import.meta.dirname, "package.json"), "utf8"));

  expect(devDependencies["@playwright/test"]).toBe(devDependencies.playwright);
});

/**
 * Waits until every run has ended, also after one that failed, because each cleans up at its own end. Tells what they gave.
 *
 * @throws the error of the first run in the list that failed.
 */
async function allDone(runs) {
  const results = await Promise.allSettled(runs);
  const failure = results.find(({ status }) => status === "rejected");
  if (failure !== undefined) {
    throw failure.reason;
  }

  return results.map(({ value }) => value);
}

/** Starts a made-up command and tells which address it has said, or why it has none. */
async function hear(code) {
  return withCommand(`setTimeout(() => {}, 1000); ${code}`, "http://127.0.0.1:9", async (command) => {
    const waitedInVain = command.ended.then(lookLater).then(() => {
      throw new Error("The flow still waits for a command that has ended.");
    });
    try {
      await Promise.race([command.hasSpoken(), waitedInVain]);

      return { address: command.address };
    } catch (error) {
      return { error };
    }
  });
}

/**
 * Has a made-up command ask an address, as a server would, and tells what its proxy and the address itself have heard. The
 * address is one of the test on this computer and never a name, so nothing leaves the computer when the proxy is not used.
 */
async function whoHears(scheme) {
  const [proxy, target] = [new SilentProxy(), new SilentProxy()];
  const address = new URL(await target.address()).host;

  return withCommand(`await fetch("${scheme}://${address}/");`, await proxy.address(), async (command) => {
    const heard = { address, proxy: [], target: [] };
    let hasEnded = false;
    command.ended.then(() => (hasEnded = true));
    while (!hasEnded && heard.proxy.length + heard.target.length === 0) {
      await wait(PAUSE_IN_MILLISECONDS);
      heard.proxy.push(...proxy.takeRequests());
      heard.target.push(...target.takeRequests());
    }

    return heard;
  });
}

/** Cleans up while a flow still waits for the first word of its command, and tells how each command ended. */
async function leaveSilentCommand() {
  return withCommandFile("setTimeout(() => {}, 1000);", async (file) => {
    const home = new TemporaryHome(file, "http://127.0.0.1:9");
    void home.start();
    await home.remove();

    return Promise.all(home.commands.map(({ ended }) => ended));
  });
}

/** Starts a made-up command, hands it on and ends it. */
async function withCommand(code, proxyAddress, use) {
  return withCommandFile(code, async (file) => {
    const command = new RunningCommand({ file, homeFolder: dirname(file), port: 0, proxyAddress });
    const guard = setTimeout(() => command.kill(), LONGEST_RUN_IN_MILLISECONDS);
    try {
      return await use(command);
    } finally {
      clearTimeout(guard);
      command.kill();
      await command.ended;
    }
  });
}

/** Writes the file of a made-up command into a folder of its own, hands it on and removes the folder. */
async function withCommandFile(code, use) {
  const folder = mkdtempSync(join(tmpdir(), "claude-lens-end-to-end-test-"));
  try {
    const file = join(folder, "command.mjs");
    writeFileSync(file, code);

    return await use(file);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Made-up pages of a browser with what counts their streams, and with ways to ask and to answer something. */
function madeUpStreams() {
  const context = new EventEmitter();
  const streams = new OpenStreams(context);
  const pages = ["first", "second", "third", "fourth", "fifth"].map((name) => ({ name, isClosed: () => false }));

  return {
    context,
    streams,
    pages,
    ask: (page, path) => {
      const request = { url: () => `http://127.0.0.1:4000${path}`, frame: () => ({ page: () => page }) };
      context.emit("request", request);

      return request;
    },
    answer: (request, status = 200) => {
      context.emit("response", { request: () => request, status: () => status });

      return request;
    },
  };
}

/**
 * Asks for the leader, changes something once it has been looked for in vain, and tells which page is named then. The clock
 * is made up, because the wait for the leader has an end that a busy machine could reach between two looks.
 */
async function leaderAfter(streams, change) {
  vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout", "performance"] });
  try {
    const leader = streams.leader();
    await vi.advanceTimersByTimeAsync(0);
    change();
    await vi.advanceTimersByTimeAsync(1000);

    return await leader;
  } finally {
    vi.useRealTimers();
  }
}

/** A made-up browser with one page, which reports the control of its policy and does what a test wants just before. */
function madeUpContext() {
  let tellTheTest;
  const page = {
    evaluate: async (_, html) => {
      context.whenLookedAt();
      tellTheTest({ page }, `style-src-attr inline ${html}`);
    },
  };
  const context = Object.assign(new EventEmitter(), {
    whenLookedAt: () => undefined,
    pages: () => [page],
    exposeBinding: async (_, tell) => {
      tellTheTest = tell;
    },
    addInitScript: async () => undefined,
  });

  return context;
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
      await waitUntilItGoesOn(folder, runner, words);
      runner.kill(signal);
    }
    const [code, endingSignal] = await closed;
    if (endingSignal === "SIGKILL" && signal !== "SIGKILL") {
      throw new Error(`The runner of a made-up flow hung until it was stopped. It wrote:\n${await words}`);
    }
    const leftFolders = () => readdirSync(temporaryFolder).filter((name) => name.startsWith("claude-lens-"));
    // A runner that ends at once leaves the clean-up to the process of the test. That one goes on for a moment, and writes
    // into the folder as its last act, so the folder can be removed only after its end.
    await waitForCleanUp(() => leftFolders().length === 0 && programsOf(folder).length === 0);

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
    "made-up.end-to-end.test.ts": `import { existsSync, mkdirSync, writeFileSync } from "node:fs";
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

/**
 * Waits until the made-up flow has started its servers and goes on.
 *
 * @throws {@link Error} if its runner ends before, which says whether it ended by itself or hung.
 */
async function waitUntilItGoesOn(folder, runner, words) {
  while (!existsSync(join(folder, "goes-on"))) {
    // A runner that a signal has ended has no exit code.
    if (runner.exitCode !== null || runner.signalCode !== null) {
      const end = runner.signalCode === null ? `ended with code ${runner.exitCode}` : "hung until it was stopped";
      throw new Error(`The runner ${end} before its made-up flow went on. It wrote:\n${await words}`);
    }
    await wait(PAUSE_IN_MILLISECONDS);
  }
}

/** Waits until a clean-up is done, or for as long as it may take. */
async function waitForCleanUp(isDone) {
  const end = Date.now() + LONGEST_CLEAN_UP_IN_MILLISECONDS;
  while (!isDone() && Date.now() < end) {
    await wait(PAUSE_IN_MILLISECONDS);
  }
}
