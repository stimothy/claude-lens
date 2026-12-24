// Starts the built server and asks it what a user needs first, because the tests run the source and not the build.
// docs/design/0004-workspace-and-checks.md explains it.

import { spawn } from "node:child_process";
import { once } from "node:events";
import { mkdtempSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import process from "node:process";
import { setTimeout as wait } from "node:timers/promises";

// The linter knows only what a file imports, and Node.js has no module for these.
const { AbortController, fetch } = globalThis;

const RUNNER = join(import.meta.dirname, "run-built-server.mjs");
// Only a guard against a server that hangs, far longer than one takes on a very busy machine.
const LONGEST_RUN_IN_SECONDS = 120;

/**
 * Starts the built server twice in a home folder of its own, with the web app that is built beside it. The first run is
 * asked for its health, its page and a script of the page, and is stopped by a request. The second one is stopped by a
 * signal, and shows that the first has left the folder in order.
 *
 * @param {{ project: string, longestRunInSeconds?: number }} options The folder of the project, and when a run counts as
 * one that hangs.
 * @throws {Error} If the server does not load, answers wrongly, does not end, or ends with another code than 0.
 */
export async function checkBuiltServer({ project, longestRunInSeconds = LONGEST_RUN_IN_SECONDS }) {
  const homeFolder = mkdtempSync(join(tmpdir(), "claude-lens-built-server-"));
  const run = (how, work) => runOnce({ project, homeFolder, longestRunInSeconds, how, work });
  try {
    await run("a request", async (address) => {
      await checkAnswers(address);
      const answer = await fetch(`${address}/api/stop`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
      });
      expectThat(answer.status === 202, `The built server did not agree to stop: ${answer.status}`);
    });
    await run("a signal", (_address, server) => server.kill("SIGTERM"));
  } finally {
    rmSync(homeFolder, { recursive: true });
  }
}

async function runOnce({ project, homeFolder, longestRunInSeconds, how, work }) {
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
        throw new Error(`The built server did not end within ${longestRunInSeconds} second(s) after ${how}.`);
      }),
      workWith(server, ended, how, work),
    ]);
  } finally {
    guard.abort();
    server.kill("SIGKILL");
    await ended;
  }
}

async function workWith(server, ended, how, work) {
  let output = "";
  const address = new Promise((resolve) => {
    for (const stream of [server.stdout, server.stderr]) {
      stream.setEncoding("utf8").on("data", (text) => {
        output += text;
        const [found] = /http:\/\/127\.0\.0\.1:\d+(?=\n)/.exec(output) ?? [];
        if (found !== undefined) {
          resolve(found);
        }
      });
    }
  });
  const endedEarly = ended.then(([code]) => {
    throw new Error(`The built server ended with code ${code} before it listened:\n${output}`);
  });
  await work(await Promise.race([address, endedEarly]), server);
  const [code] = await ended;
  expectThat(code === 0, `The built server ended with code ${code} after ${how}:\n${output}`);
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
