import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";
import { expect, test } from "vitest";

import { checkBuiltCommand } from "./built-command.mjs";

// A command that does everything right, with a server that only ends when it is told to. Each made-up command below differs
// from it in one point. A server in the background also ends when the check has removed its home folder, so that none is
// left when the check itself is wrong. Whatever goes on ends after a minute, also when the run of the tests is cut short.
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
setTimeout(() => process.exit(), 60_000).unref();
const commands = {
  "start --port 0": () => {
    writeFileSync(file, String(process.pid));
    mkdirSync(folder);
    process.on("SIGTERM", () => process.exit(0));
    setInterval(() => {}, 1000);
    console.log("claude-lens listens on http://127.0.0.1:4000");
  },
  "start --detached --port 0": () => {
    const wait = "setInterval(() => fs.existsSync(process.argv[1]) || process.exit(), 50); setTimeout(() => process.exit(), 60_000)";
    const server = spawn(process.execPath, ["-e", wait, homedir()], { detached: true, stdio: "ignore" });
    server.unref();
    writeFileSync(file, String(server.pid));
    appendFileSync(join(__dirname, "servers"), server.pid + "\\n");
    writeFileSync(join(folder, "server.json"), JSON.stringify({ processId: server.pid }));
    const head = "2026-12-24T13:20:00.000Z [" + server.pid + "] ";
    const [setting] = Object.keys(JSON.parse(readFileSync(join(folder, "settings.json"), "utf8")));
    const warning = join(folder, "settings.json") + ' holds the setting "' + setting + '", which this version of claude-lens does not know.';
    writeFileSync(join(folder, "server.log"), head + "claude-lens listens on http://127.0.0.1:4000\\n" + head + warning + "\\n");
    console.error(warning);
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
  [
    "writes something else to its log",
    'head + "claude-lens listens on http://127.0.0.1:4000',
    'head + "The oven is on.',
  ],
  ["writes a warning past its log", "head + warning", "warning"],
  ["keeps a warning of the start to itself", "console.error(warning);", ""],
  ["asks the proxy", "commands[words]();", `${ASKS_PROXY} commands[words](); });`],
];

// The server writes the file with its process ID only after a moment, and the command still waits for it.
const STILL_STARTS = [
  'writeFileSync(join(folder, "server.json"), JSON.stringify({ processId: server.pid }));',
  `writeFileSync(join(folder, "server.log"), "");
   const write = "setTimeout(() => fs.writeFileSync(process.argv[1], process.argv[2]), 500)";
   spawn(process.execPath, ["-e", write, join(folder, "server.json"), JSON.stringify({ processId: server.pid })], { detached: true, stdio: "ignore" });
   writeFileSync(join(__dirname, "still-starts"), "");
   return setInterval(() => {}, 1000);`,
];

// The server has a parent that never asks how it ended, so its process ID stays for as long as the parent goes on. The same
// happens to every server in a container whose first process does not look after the processes that others have left.
const KEEPS_ID = [
  'const server = spawn(process.execPath, ["-e", wait, homedir()], { detached: true, stdio: "ignore" });',
  `const sleep = (time) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, time);
   const start = "const { pid } = child_process.spawn(process.execPath, ['-e', ...process.argv.slice(2)], { stdio: 'ignore' });"
     + "fs.writeFileSync(process.argv[1], String(pid)); (" + sleep + ")(60_000);";
   const child = join(__dirname, "child");
   const parent = spawn(process.execPath, ["-e", start, child, wait, homedir()], { detached: true, stdio: "ignore" });
   parent.unref();
   writeFileSync(join(__dirname, "parent"), String(parent.pid));
   for (let tries = 0; tries < 6000 && !(existsSync(child) && readFileSync(child, "utf8")); tries++) sleep(10);
   const server = { pid: Number(readFileSync(child, "utf8")), unref: () => {} };`,
];

// Every program runs here and not in a test, because a test has a time limit that a busy machine can exceed. The checks
// run at the same time, because each of them waits for one program after the other.
const [good, missing, keepsId, ...faulty] = await Promise.all([
  check(GOOD_COMMAND),
  check(null),
  checkWithIdThatStays(),
  ...FAULTS.map(([name, right, wrong]) => checkWithFault(name, right, wrong)),
]);
const refusals = new Map(faulty);
const inOtherHome = await checkWith("NODE_OPTIONS", OTHER_HOME);
const inOddFolder = await checkInOddFolder();
const interrupted = await interruptCheck();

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
  ["writes a warning past its log", "wrote this to its log"],
  ["keeps a warning of the start to itself", 'ended with code 0 after "start --detached --port 0"'],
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

test("no server and no folder is left when signals end the check", () => {
  expect(interrupted).toEqual({
    code: 1,
    words: expect.stringMatching(/The check was ended by SIG(INT|TERM|HUP)\./),
    leftServers: [false],
    leftFolders: [],
  });
});

test("a server that has ended holds nothing up, also when its process ID stays", () => {
  expect(keepsId).toEqual({ error: undefined, isIdStillThere: true });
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
  // Only a command that never ends is held to a short time. Any other one could need longer on a busy machine.
  const options = name.includes("never") || name.includes("does not end") ? { longestCheckInSeconds: 1 } : {};

  return [name, await check(withFault(right, wrong), options)];
}

function withFault(right, wrong) {
  if (!GOOD_COMMAND.includes(right)) {
    throw new Error(`The good command does not hold ${right}, so nothing would be wrong.`);
  }

  return GOOD_COMMAND.replaceAll(right, wrong);
}

/** Checks a command whose server keeps its process ID, and tells whether it still had it when the check was done. */
async function checkWithIdThatStays() {
  const { error, leftServers, parent } = await check(withFault(...KEEPS_ID));
  if (isAlive(parent)) {
    process.kill(parent, "SIGKILL");
  }

  return { error, isIdStillThere: leftServers[0] };
}

async function checkInOddFolder() {
  const folder = mkdtempSync(join(tmpdir(), ODD_NAME));
  try {
    return await checkWith("TMPDIR", folder);
  } finally {
    rmSync(folder, { recursive: true });
  }
}

/**
 * Runs the program of the check, and sends it signals while the command still starts the server in the background. Only the
 * server itself can tell its process ID then, and it does so a moment later.
 */
async function interruptCheck() {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-check-built-command-"));
  const temporaryFolder = join(project, "temporary");
  let program;
  try {
    mkdirSync(temporaryFolder);
    writeCommand(project, withFault(...STILL_STARTS));
    program = spawn(process.execPath, [join(import.meta.dirname, "check-built-command.mjs")], {
      cwd: project,
      env: { ...process.env, TMPDIR: temporaryFolder },
      stdio: ["ignore", "ignore", "pipe"],
    });
    let words = "";
    program.stderr.setEncoding("utf8").on("data", (text) => {
      words += text;
    });
    const closed = once(program, "close");
    const hasEnded = () => program.exitCode !== null || program.signalCode !== null;
    while (!existsSync(join(project, "node_modules/.bin/still-starts")) && !hasEnded()) {
      await wait(50);
    }
    // All of them, because each alone would end a program that does not listen to it.
    ["SIGINT", "SIGTERM", "SIGHUP"].forEach((signal) => program.kill(signal));
    const [code] = await closed;

    return { code, words, leftServers: leftServersOf(project), leftFolders: readdirSync(temporaryFolder) };
  } finally {
    program?.kill("SIGKILL");
    rmSync(project, { recursive: true });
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
  const calls = join(project, "node_modules/.bin/calls");
  try {
    writeCommand(project, command);
    let error;
    try {
      await checkBuiltCommand({ project, ...options });
    } catch (caught) {
      error = caught;
    }

    return {
      error,
      calls: linesOf(calls),
      leftServers: leftServersOf(project),
      parent: Number(linesOf(join(project, "node_modules/.bin/parent"))[0]),
    };
  } finally {
    rmSync(project, { recursive: true });
  }
}

/** Puts a command where npm links it, or only the folder for it. */
function writeCommand(project, command) {
  const file = join(project, "node_modules/.bin/claude-lens");
  mkdirSync(dirname(file), { recursive: true });
  if (command !== null) {
    writeFileSync(file, command, { mode: 0o755 });
  }
}

/** Tells of each server that the command has put in the background whether it still runs. */
function leftServersOf(project) {
  return linesOf(join(project, "node_modules/.bin/servers")).map(isAlive);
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
