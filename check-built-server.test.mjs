import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import process from "node:process";
import { expect, test } from "vitest";

import { checkBuiltServer } from "./built-server.mjs";

const HEALTH = { name: "claude-lens", build: "0123456789ab", webApp: "ready" };
const POLICY = "default-src 'none'; frame-ancestors 'none'";
const PAGE = '<script src="/assets/first.js"></script><div id="root"></div>';

// A server that does everything right. Each made-up server below differs from it in one point.
const GOOD_SERVER = `
const { createServer } = require("node:http");
const { appendFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
exports.runServer = async (homeFolder, { port }) => {
  appendFileSync(join(__dirname, "starts"), homeFolder + " " + homedir() + " " + port + "\\n");
  const end = () => process.exit(0);
  const answers = {
    "/api/health": [200, {}, ${JSON.stringify(JSON.stringify(HEALTH))}],
    "/": [200, { "Content-Security-Policy": ${JSON.stringify(POLICY)} }, ${JSON.stringify(PAGE)}],
    "/assets/first.js": [200, { "Content-Type": "text/javascript; charset=utf-8" }, "first();"],
    "/api/stop": [202, { Connection: "close" }, "{}"],
  };
  const server = createServer((request, response) => {
    const [status, headers, body] = answers[request.url];
    response.writeHead(status, headers).end(body);
    if (request.url === "/api/stop" && request.method === "POST") server.close(end);
  });
  process.on("SIGTERM", end);
  server.listen(port, "127.0.0.1", () => console.log("claude-lens listens on http://127.0.0.1:" + server.address().port));
};`;

// Every program runs here and not in a test, because a test has a time limit that a busy machine can exceed.
const good = await check(GOOD_SERVER);
const refusals = new Map();
for (const [name, right, wrong] of [
  ["does not load", "exports.runServer", "throw new Error('It is broken.'); exports.runServer"],
  ["ends before it listens", "const end =", "process.exit(3); const end ="],
  ["never listens", "server.listen(", "setInterval(() => {}, 1000); (() => {})("],
  ["is another program", '\\"claude-lens\\"', '\\"other\\"'],
  ["runs from no build", '\\"0123456789ab\\"', "null"],
  ["finds no web app", '\\"ready\\"', '\\"missing\\"'],
  ["shows another page", "root", "other"],
  ["lets its page be framed", "frame-ancestors", "frame-src"],
  ["lacks a script of its page", '"/assets/first.js": [200', '"/assets/first.js": [404'],
  ["sends a script as something else", "text/javascript", "text/plain"],
  ["refuses to stop", "[202", "[403"],
  ["fails when a request stops it", "server.close(end)", "server.close(() => process.exit(1))"],
  ["does not end when a request stops it", "server.close(end)", "0"],
  ["fails at a signal", '"SIGTERM", end', '"SIGTERM", () => process.exit(1)'],
  ["does not end at a signal", '"SIGTERM", end', '"SIGTERM", () => {}'],
]) {
  if (!GOOD_SERVER.includes(right)) {
    throw new Error(`The good server does not hold ${right}, so nothing would be wrong.`);
  }
  // Only a server that never ends is held to a short time. Any other one could need longer on a busy machine.
  const options = name.includes("never") || name.includes("does not end") ? { longestRunInSeconds: 1 } : {};
  refusals.set(name, (await check(GOOD_SERVER.replaceAll(right, wrong), options)).error);
}
const withoutParent = runWithClosedInput();

test("a server that answers and ends as it should passes, on a port of the system and in a folder of its own", () => {
  const starts = good.starts.map((start) => start.split(" "));

  expect(good.error).toBeUndefined();
  expect(starts).toHaveLength(2);
  for (const [homeFolder, homeOfTheProcess, port] of starts) {
    expect(homeFolder).toContain("claude-lens-built-server-");
    expect(homeOfTheProcess).toBe(homeFolder);
    expect(existsSync(homeFolder)).toBe(false);
    expect(port).toBe("0");
  }
});

test.each([
  ["does not load", "It is broken."],
  ["ends before it listens", "ended with code 3 before it listened"],
  ["never listens", "did not end within 1 second"],
  ["is another program", "health"],
  ["runs from no build", "health"],
  ["finds no web app", "health"],
  ["shows another page", "page"],
  ["lets its page be framed", "page"],
  ["lacks a script of its page", "/assets/first.js"],
  ["sends a script as something else", "/assets/first.js"],
  ["refuses to stop", "stop"],
  ["fails when a request stops it", "ended with code 1 after a request"],
  ["does not end when a request stops it", "did not end within 1 second"],
  ["fails at a signal", "ended with code 1 after a signal"],
  ["does not end at a signal", "did not end within 1 second"],
])("a server that %s is refused", (name, message) => {
  expect(refusals.get(name)?.message).toContain(message);
});

test("a server whose check is gone ends by itself", () => {
  expect(withoutParent.signal).toBeNull();
  expect(withoutParent.status).toBe(1);
});

async function check(server, options = {}) {
  const project = projectWith(server);
  try {
    let error;
    try {
      await checkBuiltServer({ project, ...options });
    } catch (caught) {
      error = caught;
    }
    const starts = readdirSync(join(project, "packages/server/dist")).includes("starts")
      ? readFileSync(join(project, "packages/server/dist/starts"), "utf8").trim().split("\n")
      : [];

    return { error, starts };
  } finally {
    rmSync(project, { recursive: true });
  }
}

function runWithClosedInput() {
  const project = projectWith(GOOD_SERVER);
  try {
    return spawnSync(
      process.execPath,
      [join(import.meta.dirname, "run-built-server.mjs"), join(project, "packages/server/dist/index.js"), project],
      { input: "", timeout: 120_000, killSignal: "SIGKILL" },
    );
  } finally {
    rmSync(project, { recursive: true });
  }
}

function projectWith(server) {
  const project = mkdtempSync(join(tmpdir(), "claude-lens-check-built-server-"));
  const entry = join(project, "packages/server/dist/index.js");
  mkdirSync(dirname(entry), { recursive: true });
  writeFileSync(entry, server);

  return project;
}
