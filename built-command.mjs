// Runs the command claude-lens as a person does, from the link that npm has made to the built code, because the tests run
// the source and not the build. docs/design/0004-workspace-and-checks.md explains it.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { createServer } from "node:net";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";

// The linter knows only what a file imports, and Node.js has no module for this one.
const { AbortController } = globalThis;

// Only a guard against a command that hangs, far longer than all of them take on a very busy machine.
const LONGEST_CHECK_IN_SECONDS = 120;
const NOTHING = /^$/;
const WRONG_USE = /^claude-lens does not understand "restart"\.\n\nUsage: claude-lens <command>\n/;
const FIRST_LINE = /^claude-lens listens on (http:\/\/127\.0\.0\.1:\d+)\n$/;

/**
 * Starts the server with the command, asks for its status, stops it and asks again, in a home folder of its own. It also
 * uses the command in a wrong way, and asks for the status without reading the answer.
 *
 * The environment names a proxy, which may hear nothing of all this.
 *
 * @param {{ project: string, longestCheckInSeconds?: number }} options The folder of the project, and when the check
 * counts as one that hangs.
 * @throws {Error} If the command would use another home folder, says something else than it should, says it on the
 * wrong output or ends with another code than it should.
 */
export async function checkBuiltCommand({ project, longestCheckInSeconds = LONGEST_CHECK_IN_SECONDS }) {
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
    // Every program is started here, so that none is left running, however the check ends.
    const run = (file, ...words) => {
      const program = new RunningProgram(spawn(file, words, { env: environment, stdio: ["ignore", "pipe", "pipe"] }));
      programs.push(program);

      return program;
    };
    await Promise.race([
      wait(longestCheckInSeconds * 1000, undefined, { signal: guard.signal }).then(() => {
        throw new Error(`The built command did not end within ${longestCheckInSeconds} second(s).`);
      }),
      checkCommands(join(project, "node_modules/.bin/claude-lens"), homeFolder, run),
    ]);
    expectThat(!proxy.wasAsked, "The built command sent a request to the proxy of the environment.");
  } finally {
    guard.abort();
    await Promise.all(programs.map((program) => program.end()));
    proxy.close();
    rmSync(homeFolder, { recursive: true });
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
  await expectEnd(run(command, "stop"), 0, /^claude-lens has stopped\.\n$/);
  await expectEnd(server, 0, FIRST_LINE);
  await expectEnd(run(command, "status"), 1, /^claude-lens does not run\.\n$/);
}

function statusOf(address, processId, homeFolder) {
  const [quotedAddress, quotedHome] = [address, homeFolder].map((text) => text.replaceAll(/[.\\]/g, "\\$&"));

  return new RegExp(
    [
      `^claude-lens runs on ${quotedAddress}`,
      `  Started   \\d{4}-\\d\\d-\\d\\d \\d\\d:\\d\\d, process ${processId}`,
      "  Build     [0-9a-f]{12}, the one on this disk",
      "  Web app   ready",
      `  Files     ${quotedHome}/\\.claude-lens\n$`,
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
