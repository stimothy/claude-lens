import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";

import { checkBuiltCommand } from "./built-command.mjs";

// A command that does everything right, with a server that only ends when it is told to. Each made-up command below differs
// from it in one point. A server in the background also ends when the check has removed its home folder, so that none is
// left when the check itself is wrong.
const GOOD_COMMAND = `#!${process.execPath}
const { spawn } = require("node:child_process");
const { appendFileSync, existsSync, mkdirSync, readFileSync, rmSync, writeFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const file = join(homedir(), "server");
const words = process.argv.slice(2).join(" ");
appendFileSync(join(__dirname, "calls"), homedir() + " " + words + "\\n");
const folder = join(homedir(), ".claude-lens");
const processId = () => Number(readFileSync(file, "utf8"));
const commands = {
  "start --port 0": () => {
    writeFileSync(file, String(process.pid));
    process.on("SIGTERM", () => process.exit(0));
    setInterval(() => {}, 1000);
    console.log("claude-lens listens on http://127.0.0.1:4000");
  },
  "start --detached --port 0": () => {
    const wait = "setInterval(() => fs.existsSync(process.argv[1]) || process.exit(), 50)";
    const server = spawn(process.execPath, ["-e", wait, homedir()], { detached: true, stdio: "ignore" });
    server.unref();
    writeFileSync(file, String(server.pid));
    appendFileSync(join(__dirname, "servers"), server.pid + "\\n");
    mkdirSync(folder);
    writeFileSync(join(folder, "server.json"), JSON.stringify({ processId: server.pid }));
    const entry = "2026-12-24T13:20:00.000Z [" + server.pid + "] claude-lens listens on http://127.0.0.1:4000";
    writeFileSync(join(folder, "server.log"), entry + "\\n");
    console.log("claude-lens runs in the background on http://127.0.0.1:4000 (process " + server.pid + ").");
    console.log("Its log: " + join(folder, "server.log"));
  },
  status: () => {
    if (!existsSync(file)) {
      console.log("claude-lens does not run.");
      process.exit(1);
    }
    console.log("claude-lens runs on http://127.0.0.1:4000");
    console.log("  Started   2026-12-24 13:20, process " + processId());
    console.log("  Build     0123456789ab, the one on this disk");
    console.log("  Web app   ready");
    console.log("  Files     " + folder);
    console.log("  Log       " + join(folder, "server.log") + ", if it was started in the background");
  },
  restart: () => {
    console.error('claude-lens does not understand "restart".\\n\\nUsage: claude-lens <command>');
    process.exit(2);
  },
  stop: () => {
    process.kill(processId(), "SIGTERM");
    rmSync(file);
    console.log("claude-lens has stopped.");
  },
};
commands[words]();
`;
const ASKS_PROXY = 'require("node:net").connect(new URL(process.env.HTTP_PROXY).port, "127.0.0.1").on("close", () => {';
// Every character that means something in a regular expression and may stand in the name of a folder, and a space.
const ODD_NAME = "claude-lens [a-b](1)+{2}^$|.*? ";
const OTHER_HOME = `--import "data:text/javascript,import os from 'node:os'; os.homedir = () => '/elsewhere';"`;

// One point in which a made-up command differs from the good one.
const FAULTS = [
  ["does not start the server", '"start --port 0": () => {', '"start --port 0": () => { return console.error("No.");'],
  ["never says that it listens", 'console.log("claude-lens listens on http://127.0.0.1:4000")', "0"],
  ["warns of an old build", "commands[words]();", 'console.error("This is the old code."); commands[words]();'],
  ["runs another build", "the one on this disk", "but the one on this disk is ba9876543210"],
  ["finds another server", "+ processId()", "+ 1"],
  ["finds no web app", "ready", "missing"],
  ["does not end the server", 'process.on("SIGTERM", () => process.exit(0));', 'process.on("SIGTERM", () => {});'],
  [
    "ends the server with a failure",
    'process.on("SIGTERM", () => process.exit(0));',
    'process.on("SIGTERM", () => process.exit(1));',
  ],
  ["still finds a server that has stopped", "rmSync(file);", ""],
  ["says with success that no server runs", "process.exit(1);", "process.exit(0);"],
  ["tells a result on the standard error", 'console.log("claude-lens has', 'console.error("claude-lens has'],
  [
    "tells a refusal on the standard output",
    "console.error('claude-lens does not",
    "console.log('claude-lens does not",
  ],
  [
    "fails when nobody reads its result",
    "commands[words]();",
    'process.stdout.on("error", () => process.exit(1)); commands[words]();',
  ],
  [
    "starts nothing in the background",
    '"start --detached --port 0": () => {',
    '"start --detached --port 0": () => { return;',
  ],
  ["does not say which process it leaves in the background", '4000 (process " + server.pid + ").")', '4000.")'],
  [
    "gives up on a server in the background that still starts",
    'writeFileSync(join(folder, "server.json"), JSON.stringify({ processId: server.pid }));',
    'console.error("claude-lens still starts (process " + server.pid + ")."); process.exit(1);',
  ],
  [
    "starts a server in the background on the port of the tool",
    "in the background on http://127.0.0.1:4000",
    "in the background on http://127.0.0.1:25367",
  ],
  ["writes something else to its log", 'claude-lens listens on http://127.0.0.1:4000";', 'The oven is on.";'],
  ["asks the proxy", "commands[words]();", `${ASKS_PROXY} commands[words](); });`],
];

// Every program runs here and not in a test, because a test has a time limit that a busy machine can exceed. The checks
// run at the same time, because each of them waits for one program after the other.
const [good, missing, ...faulty] = await Promise.all([
  check(GOOD_COMMAND),
  check(null),
  ...FAULTS.map(([name, right, wrong]) => checkWithFault(name, right, wrong)),
]);
const refusals = new Map(faulty);
const inOtherHome = await checkWith("NODE_OPTIONS", OTHER_HOME);
const inOddFolder = await checkInOddFolder();

test("a command that does all it should passes, in a home folder of the check", () => {
  const homeFolder = good.calls[0].slice(0, -" start --port 0".length);

  expect(good.error).toBeUndefined();
  expect(good.calls).toEqual(
    [
      ...["start --port 0", "status", "status", "restart", "stop", "status"],
      ...["start --detached --port 0", "status", "stop", "status"],
    ].map((words) => `${homeFolder} ${words}`),
  );
  expect(homeFolder).toContain("claude-lens-built-command-");
  expect(existsSync(homeFolder)).toBe(false);
});

test.each([
  ["does not start the server", "did not start the server"],
  ["never says that it listens", "did not end within 1 second"],
  ["warns of an old build", 'after "status"'],
  ["tells a result on the standard error", 'after "stop"'],
  ["tells a refusal on the standard output", 'ended with code 2 after "restart"'],
  ["fails when nobody reads its result", 'ended with code 1 after "status"'],
  ["runs another build", 'after "status"'],
  ["finds another server", 'after "status"'],
  ["finds no web app", 'after "status"'],
  ["does not end the server", "did not end within 1 second"],
  ["ends the server with a failure", 'ended with code 1 after "start --port 0"'],
  ["still finds a server that has stopped", 'ended with code 0 after "status"'],
  ["says with success that no server runs", 'ended with code 0 after "status"'],
  ["starts nothing in the background", 'ended with code 0 after "start --detached --port 0"'],
  ["does not say which process it leaves in the background", 'ended with code 0 after "start --detached --port 0"'],
  ["gives up on a server in the background that still starts", 'ended with code 1 after "start --detached --port 0"'],
  ["starts a server in the background on the port of the tool", 'ended with code 0 after "start --detached --port 0"'],
  ["writes something else to its log", "wrote this to its log"],
  ["asks the proxy", "sent a request to the proxy"],
])("a command that %s is refused", (name, message) => {
  expect(refusals.get(name)?.error?.message).toContain(message);
});

test.each([
  "does not say which process it leaves in the background",
  "gives up on a server in the background that still starts",
  "writes something else to its log",
])("no server is left when a command %s", (name) => {
  expect(refusals.get(name)?.leftServers).toEqual([false]);
});

test("a temporary folder may have any name", () => {
  expect(inOddFolder.error).toBeUndefined();
  expect(inOddFolder.calls[0]).toContain(ODD_NAME);
});

test("a command that npm has not linked is refused", () => {
  expect(missing.error?.message).toContain("ENOENT");
});

test("nothing is run when it would use another home folder, because it would read what a person keeps there", () => {
  expect(inOtherHome.error?.message).toContain("would use the home folder /elsewhere");
  expect(inOtherHome.calls).toEqual([]);
});

async function checkWithFault(name, right, wrong) {
  if (!GOOD_COMMAND.includes(right)) {
    throw new Error(`The good command does not hold ${right}, so nothing would be wrong.`);
  }
  // Only a command that never ends is held to a short time. Any other one could need longer on a busy machine.
  const options = name.includes("never") || name.includes("does not end") ? { longestCheckInSeconds: 1 } : {};

  return [name, await check(GOOD_COMMAND.replaceAll(right, wrong), options)];
}

async function checkInOddFolder() {
  const folder = mkdtempSync(join(tmpdir(), ODD_NAME));
  try {
    return await checkWith("TMPDIR", folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/** Checks the good command while a variable of the environment has another value. */
async function checkWith(variable, value) {
  const { [variable]: before } = process.env;
  process.env[variable] = value;
  try {
    return await check(GOOD_COMMAND);
  } finally {
    if (before === undefined) {
      delete process.env[variable];
    } else {
      process.env[variable] = before;
    }
  }
}

/** Checks a command, and tells what went wrong, how it was called and whether each server that it started still runs. */
async function check(command, options = {}) {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-check-built-command-"));
  const file = join(project, "node_modules/.bin/claude-lens");
  const calls = join(dirname(file), "calls");
  try {
    mkdirSync(dirname(file), { recursive: true });
    if (command !== null) {
      writeFileSync(file, command, { mode: 0o755 });
    }
    let error;
    try {
      await checkBuiltCommand({ project, ...options });
    } catch (caught) {
      error = caught;
    }

    return { error, calls: linesOf(calls), leftServers: linesOf(join(dirname(file), "servers")).map(isAlive) };
  } finally {
    rmSync(project, { recursive: true });
  }
}

function linesOf(file) {
  return existsSync(file) ? readFileSync(file, "utf8").trim().split("\n") : [];
}

function isAlive(processId) {
  try {
    return process.kill(Number(processId), 0);
  } catch {
    // The system knows no such process.
    return false;
  }
}
