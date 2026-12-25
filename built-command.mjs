// Runs the command claude-lens as a person does, from the link that npm has made to the built code, because the tests run
// the source and not the build. docs/design/0004-workspace-and-checks.md explains it.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { performance } from "node:perf_hooks";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";

// The linter knows only what a file imports, and Node.js has no module for this one.
const { AbortController } = globalThis;

// Only a guard against a command that hangs, far longer than all of them take on a very busy machine.
const LONGEST_CHECK_IN_SECONDS = 120;
const NOTHING = /^$/;
const WRONG_USE = /^claude-lens does not understand "restart"\.\n\nUsage: claude-lens <command>\n/;
const STOPPED = /^claude-lens has stopped\.\n$/;
const NOT_RUNNING = /^claude-lens does not run\.\n$/;
const PAUSE_IN_MILLISECONDS = 50;
// Only a guard against a server that never writes its file, far longer than any needs to start on a busy machine.
const LONGEST_START_IN_MILLISECONDS = 10_000;
// A server that is killed is gone in a moment. Its process ID can stay for good, in a container whose first process does not
// look after the processes that others have left.
const LONGEST_END_IN_MILLISECONDS = 5000;
const FIRST_LINE = /^claude-lens listens on (http:\/\/127\.0\.0\.1:\d+)\n$/;

/**
 * Starts the server with the command, asks for its status, stops it and asks again, in a home folder of its own. It does so
 * twice, first with a server in the terminal and then with one in the background. It also uses the command in a wrong way,
 * and asks for the status without reading the answer. The command that opens the page is left out, because no check may
 * open the browser of the user.
 *
 * The environment names a proxy, which may hear nothing of all this.
 *
 * @param {{ project: string, longestCheckInSeconds?: number, interruption?: AbortSignal }} options The folder of the
 * project, when the check counts as one that hangs, and what ends it early.
 * @throws {Error} If the command would use another home folder, says something else than it should, says it on the
 * wrong output or ends with another code than it should.
 */
export async function checkBuiltCommand({ project, longestCheckInSeconds = LONGEST_CHECK_IN_SECONDS, interruption }) {
  const homeFolder = mkdtempSync(join(tmpdir(), "claude-lens-built-command-"));
  const programs = [];
  const guard = new AbortController();
  const proxy = createServer((socket) => {
    proxy.wasAsked = true;
    socket.destroy();
  });
  try {
    await once(proxy.listen(0, "127.0.0.1"), "listening");
    const address = `http://127.0.0.1:${proxy.address().port}`;
    const environment = {
      ...process.env,
      HOME: homeFolder,
      USERPROFILE: homeFolder,
      NODE_USE_ENV_PROXY: "1",
      HTTP_PROXY: address,
      http_proxy: address,
      NO_PROXY: "",
      no_proxy: "",
    };
    // Every program is started here, so that none is left running, however the check ends. None is started any more once it
    // ends, because the clean-up would not know of it.
    const run = (file, ...words) => {
      guard.signal.throwIfAborted();
      const program = new RunningProgram(spawn(file, words, { env: environment, stdio: ["ignore", "pipe", "pipe"] }));
      programs.push(program);

      return program;
    };
    interruption?.throwIfAborted();
    await Promise.race([
      wait(longestCheckInSeconds * 1000, undefined, { signal: guard.signal }).then(() => {
        throw new Error(`The built command did not end within ${longestCheckInSeconds} second(s).`);
      }),
      checkCommands(join(project, "node_modules/.bin/claude-lens"), homeFolder, run),
      new Promise((_, reject) => interruption?.addEventListener("abort", () => reject(interruption.reason))),
    ]);
    expectThat(!proxy.wasAsked, "The built command sent a request to the proxy of the environment.");
  } finally {
    guard.abort();
    await Promise.all(programs.map((program) => program.end()));
    try {
      await endServerInBackground(homeFolder, programs);
    } finally {
      proxy.close();
      rmSync(homeFolder, { recursive: true });
    }
  }
}

/** A program that runs, and what it has written so far. */
class RunningProgram {
  output = "";
  errorOutput = "";

  constructor(child) {
    this.child = child;
    // A program that cannot be started has no end, only an error.
    this.ended = Promise.race([once(child, "close"), once(child, "error").then(([error]) => Promise.reject(error))]);
    this.ended.catch(() => undefined);
    this.hasWritten = new Promise((resolve) => {
      child.stdout.setEncoding("utf8").on("data", (text) => {
        this.output += text;
        if (this.output.includes("\n")) {
          resolve();
        }
      });
    });
    child.stderr.setEncoding("utf8").on("data", (text) => {
      this.errorOutput += text;
    });
  }

  async result() {
    const [code] = await this.ended;

    return { code, output: this.output, errorOutput: this.errorOutput };
  }

  async end() {
    this.child.kill("SIGKILL");
    await this.ended.catch(() => undefined);
  }
}

async function checkCommands(command, homeFolder, run) {
  // Comes first, because the server would otherwise read and save the sessions of the person who runs the check.
  const { output: home } = await run(process.execPath, "--print", "require('node:os').homedir()").result();
  expectThat(home === `${homeFolder}\n`, `The built command would use the home folder ${home}`);

  const server = run(command, "start", "--port", "0");
  await Promise.race([server.hasWritten, server.ended]);
  const [, address] = FIRST_LINE.exec(server.output) ?? [];
  expectThat(
    address !== undefined,
    `The built command did not start the server:\n${server.output}${server.errorOutput}`,
  );

  await expectEnd(run(command, "status"), 0, statusOf(address, server.child.pid, homeFolder));
  const unread = run(command, "status");
  unread.child.stdout.destroy();
  await expectEnd(unread, 0, NOTHING);
  await expectEnd(run(command, "restart"), 2, NOTHING, WRONG_USE);
  await expectEnd(run(command, "stop"), 0, STOPPED);
  await expectEnd(server, 0, FIRST_LINE);
  await expectEnd(run(command, "status"), 1, NOT_RUNNING);

  await checkBackground(command, homeFolder, run);
}

async function checkBackground(command, homeFolder, run) {
  const dataFolder = join(homeFolder, ".claude-lens");
  const logFile = join(dataFolder, "server.log");
  // Makes the server warn of something, because a warning goes another way to the log than what the server says.
  const settingsFile = join(dataFolder, "settings.json");
  writeFileSync(settingsFile, '{ "oven": "on" }');
  const warning = `${settingsFile} holds the setting "oven", which this version of claude-lens does not know.\n`;
  const start = run(command, "start", "--detached", "--port", "0");
  // The port of the tool is refused, because a server that takes it has not heard that the system should choose one.
  const words = new RegExp(
    "^claude-lens runs in the background on (http://127\\.0\\.0\\.1:(?!25367\\b)\\d+) \\(process (\\d+)\\)\\.\n" +
      `Its log: ${RegExp.escape(logFile)}\n$`,
  );
  await expectEnd(start, 0, words, new RegExp(`^${RegExp.escape(warning)}$`));
  const [, address, processId] = words.exec(start.output);
  await expectEnd(run(command, "status"), 0, statusOf(address, processId, homeFolder));
  await expectEnd(run(command, "stop"), 0, STOPPED);
  await expectEnd(run(command, "status"), 1, NOT_RUNNING);
  const log = readFileSync(logFile, "utf8");
  const head = `\\d{4}-\\d\\d-\\d\\dT\\S+Z \\[${processId}\\] `;
  const entries = [`claude-lens listens on ${address}\n`, warning].map((text) => head + RegExp.escape(text));
  expectThat(
    new RegExp(`^${entries.join("")}$`).test(log),
    `The server in the background wrote this to its log:\n${log}`,
  );
}

/**
 * Ends a server in the background that the command has left. Nothing else does, because it goes on when the check ends. Its
 * process is named by the file of the server, or by the words of the command when the server never came so far.
 *
 * When the start itself was cut off, the server may still be about to write its file, and nothing else names it. The log is
 * there by then, because the command makes it first.
 */
async function endServerInBackground(homeFolder, programs) {
  const serverFile = join(homeFolder, ".claude-lens/server.json");
  const wasCutOff = programs.some(({ child }) => child.signalCode !== null && child.spawnargs.includes("--detached"));
  if (wasCutOff && existsSync(join(homeFolder, ".claude-lens/server.log"))) {
    await waitUntil(() => existsSync(serverFile), LONGEST_START_IN_MILLISECONDS);
  }
  const named = existsSync(serverFile) ? [JSON.parse(readFileSync(serverFile, "utf8")).processId] : [];
  for (const { errorOutput } of programs) {
    const [, processId] = /^claude-lens still starts \(process (\d+)\)/m.exec(errorOutput) ?? [];
    if (processId !== undefined) {
      named.push(Number(processId));
    }
  }
  for (const processId of named) {
    if (isAlive(processId)) {
      process.kill(processId, "SIGKILL");
      await waitUntil(() => !isAlive(processId), LONGEST_END_IN_MILLISECONDS);
    }
  }
}

/** Waits until something holds, or for as long as it may take. */
async function waitUntil(holds, longestWait) {
  const end = performance.now() + longestWait;
  while (!holds() && performance.now() < end) {
    await wait(PAUSE_IN_MILLISECONDS);
  }
}

function isAlive(processId) {
  try {
    return process.kill(processId, 0);
  } catch {
    // The system knows no such process.
    return false;
  }
}

function statusOf(address, processId, homeFolder) {
  return new RegExp(
    [
      `^claude-lens runs on ${RegExp.escape(address)}`,
      `  Started   \\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d, process ${processId}`,
      "  Build     [0-9a-f]{12}, the one on this disk",
      "  Web app   ready",
      `  Files     ${RegExp.escape(homeFolder)}/\\.claude-lens`,
      `  Log       ${RegExp.escape(homeFolder)}/\\.claude-lens/server\\.log, if it was started in the background\n$`,
    ].join("\n"),
  );
}

async function expectEnd(program, expectedCode, expectedOutput, expectedErrorOutput = NOTHING) {
  const { code, output, errorOutput } = await program.result();
  const words = program.child.spawnargs.slice(1).join(" ");
  expectThat(
    code === expectedCode && expectedOutput.test(output) && expectedErrorOutput.test(errorOutput),
    `The built command ended with code ${code} after "${words}" and wrote this:\n${output}\n` +
      `It wrote this to the standard error:\n${errorOutput}`,
  );
}

function expectThat(isRight, message) {
  if (!isRight) {
    throw new Error(message);
  }
}
