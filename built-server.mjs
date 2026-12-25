// Starts the built server and asks it what a user needs first, because the tests run the source and not the build.
// docs/design/0004-workspace-and-checks.md explains it.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";

// The linter knows only what a file imports, and Node.js has no module for these.
const { AbortController, fetch } = globalThis;

const RUNNER = join(import.meta.dirname, "run-built-server.mjs");
// Only a guard against a server that hangs, far longer than one takes on a very busy machine.
const LONGEST_RUN_IN_SECONDS = 120;
const PAUSE_IN_MILLISECONDS = 50;
// A session that exists only here, with a row that Claude Code writes when a user names a session.
const SESSION_ID = "00000000-0000-4000-8000-000000000001";
const ROW = { type: "custom-title", sessionId: SESSION_ID, customTitle: "Rolls" };
// What the server writes when nothing is wrong.
const FIRST_LINE = /^claude-lens listens on http:\/\/127\.0\.0\.1:\d+\n$/;

/**
 * Starts the built server several times in one home folder of its own, with the web app that is built beside it and a
 * made-up transcript. Each run also shows that the one before has left the folder in order:
 *
 * 1. The first is asked for its health, its page, a script of the page and the session of the transcript, and is stopped
 *    by a request while a page listens to its events.
 * 2. In the second, other code writes to the console, Node.js warns, and nothing catches an error.
 * 3. The third is stopped by a signal.
 * 4. In the fourth, nobody reads what the server writes any more.
 *
 * What a run writes is compared as a whole.
 *
 * @param {{ project: string, longestRunInSeconds?: number }} options The folder of the project, and when a run counts as
 * one that hangs.
 * @throws {Error} If the server does not load, answers wrongly, does not end, ends with another code than it should, or
 * writes something else than it should.
 */
export async function checkBuiltServer({ project, longestRunInSeconds = LONGEST_RUN_IN_SECONDS }) {
  const homeFolder = mkdtempSync(join(tmpdir(), "claude-lens-built-server-"));
  const run = (how, work, expected = {}) =>
    runOnce({ project, homeFolder, longestRunInSeconds, how, work, code: 0, output: FIRST_LINE, ...expected });
  try {
    haveTranscript(homeFolder);
    await run("a request", async (address, server) => {
      await checkAnswers(address);
      await checkSession(address, homeFolder, server);
      const events = await listen(address);
      // Both are waited for at once, because a stream that is cut can end before the answer to the stop arrives. Nobody
      // would hear that error otherwise, and Node.js ends the check for one that nobody hears.
      await Promise.all([events.end, stopByRequest(address)]);
    });
    await run(
      "an error that nothing catches",
      async (_address, server, output) => {
        server.stdin.write("write");
        await output(/Node\.js warns:\n.*\n/);
        server.stdin.write("fail");
      },
      { code: 1, output: outputOfFailure() },
    );
    await run("a signal", (_address, server) => server.kill("SIGTERM"));
    await run("nobody reads what it writes", (_address, server) => {
      server.stdout.destroy();
      server.stderr.destroy();
      // The signal comes from the process itself, so that it cannot come before the failed write.
      server.stdin.write("write stop");
    });
  } finally {
    rmSync(homeFolder, { recursive: true });
  }
}

function haveTranscript(homeFolder) {
  const folder = join(homeFolder, ".claude/projects/bakery");
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, `${SESSION_ID}.jsonl`), `${JSON.stringify(ROW)}\n`);
}

// Holds only the place of each frame, whatever the frames are.
function outputOfFailure() {
  const frames = "(?: {4}at .*\\n)*";

  return new RegExp(
    [
      FIRST_LINE.source.slice(0, -1),
      "Something of the type string was written with console\\.log, and is not shown\\.\\n",
      `Node\\.js warns:\\nError: <withheld>\\n${frames}`,
      `claude-lens ends because something went wrong\\.\\nTypeError: <withheld>\\n${frames}$`,
    ].join(""),
  );
}

async function runOnce({ project, homeFolder, longestRunInSeconds, ...run }) {
  // The home folder of the process is the made one too, so that no mistake can reach the files of a real user.
  const server = spawn(process.execPath, [RUNNER, join(project, "packages/server/dist/index.js"), homeFolder], {
    env: { ...process.env, HOME: homeFolder, USERPROFILE: homeFolder },
    stdio: "pipe",
  });
  const ended = once(server, "close");
  const guard = new AbortController();
  try {
    await Promise.race([
      wait(longestRunInSeconds * 1000, undefined, { signal: guard.signal }).then(() => {
        throw new Error(`The built server did not end within ${longestRunInSeconds} second(s) after ${run.how}.`);
      }),
      workWith(server, ended, run),
    ]);
  } finally {
    guard.abort();
    server.kill("SIGKILL");
    await ended;
  }
}

async function workWith(server, ended, { how, work, code: expectedCode, output: expectedOutput }) {
  let output = "";
  const listeners = new Set();
  for (const stream of [server.stdout, server.stderr]) {
    stream.setEncoding("utf8").on("data", (text) => {
      output += text;
      listeners.forEach((listener) => listener());
    });
  }
  // Waits until the server has written something that matches.
  const outputWith = (pattern) =>
    new Promise((resolve) => {
      const look = () => {
        const [found] = pattern.exec(output) ?? [];
        if (found !== undefined) {
          resolve(found);
        }
      };
      listeners.add(look);
      look();
    });
  const endedEarly = ended.then(([code]) => {
    throw new Error(`The built server ended with code ${code} before it listened:\n${output}`);
  });
  const address = await Promise.race([outputWith(/http:\/\/127\.0\.0\.1:\d+(?=\n)/), endedEarly]);
  await work(address, server, outputWith);
  const [code] = await ended;
  expectThat(code === expectedCode, `The built server ended with code ${code} after ${how}:\n${output}`);
  expectThat(
    expectedOutput.test(output),
    `The built server wrote something else than it should after ${how}:\n${output}`,
  );
}

async function stopByRequest(address) {
  const answer = await fetch(`${address}/api/stop`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
  });
  expectThat(answer.status === 202, `The built server did not agree to stop: ${answer.status}`);
}

/** Listens to the events as a page does. The end is fulfilled only when the server ends the stream and does not cut it. */
async function listen(address) {
  const answer = await fetch(`${address}/api/events`);
  expectThat(
    answer.ok && answer.headers.get("Content-Type") === "text/event-stream",
    `The built server sends no events: ${answer.status}`,
  );

  return {
    end: answer.text().catch((error) => {
      throw new Error("The built server cut the stream of events instead of ending it.", { cause: error });
    }),
  };
}

/** Asks for the session of the transcript, which runs as far as its marker says. */
async function checkSession(address, homeFolder, server) {
  mkdirSync(join(homeFolder, ".claude/sessions"));
  writeFileSync(join(homeFolder, `.claude/sessions/${server.pid}.json`), JSON.stringify({ sessionId: SESSION_ID }));
  let reading;
  do {
    await wait(PAUSE_IN_MILLISECONDS);
    reading = await (await fetch(`${address}/api/reading`)).json();
  } while (reading.activity === "reading");
  const session = await (await fetch(`${address}/api/sessions/${SESSION_ID}`)).json();
  expectThat(
    reading.activity === "following" && session.title === "Rolls" && session.running === "running",
    `The built server tells a wrong session: ${JSON.stringify({ reading, session })}`,
  );
}

async function checkAnswers(address) {
  const health = await (await fetch(`${address}/api/health`)).json();
  expectThat(
    health.name === "claude-lens" && /^[0-9a-f]{12}$/.test(health.build) && health.webApp === "ready",
    `The built server tells a wrong health: ${JSON.stringify(health)}`,
  );

  const page = await fetch(address);
  const html = await page.text();
  const policy = page.headers.get("Content-Security-Policy") ?? "";
  expectThat(
    html.includes('<div id="root">') && policy.endsWith("frame-ancestors 'none'"),
    `The built server shows a wrong page, with the policy "${policy}":\n${html}`,
  );

  const [, script] = /<script src="([^"]*)"/.exec(html) ?? [];
  const answer = await fetch(`${address}${script}`);
  await answer.text();
  expectThat(
    answer.ok && answer.headers.get("Content-Type")?.startsWith("text/javascript"),
    `The built server does not send ${script}, which its page needs: ${answer.status}`,
  );
}

function expectThat(isRight, message) {
  if (!isRight) {
    throw new Error(message);
  }
}
