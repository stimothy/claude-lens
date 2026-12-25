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
const { appendFileSync, readdirSync, readFileSync } = require("node:fs");
const { homedir } = require("node:os");
const { join } = require("node:path");
const write = (stream, line) => stream.write(line + "\\n");
const markers = (homeFolder) => {
  try { return readdirSync(join(homeFolder, ".claude/sessions")); } catch { return []; }
};
exports.runServer = async (homeFolder, { port }) => {
  process.stdout.on("error", () => {});
  process.stderr.on("error", () => {});
  console.log = () => write(process.stderr, "Something of the type string was written with console.log, and is not shown.");
  process.removeAllListeners("warning").on("warning", () => write(process.stderr, "Node.js warns:\\nError: <withheld>"));
  process.on("uncaughtException", () => {
    write(process.stderr, "claude-lens ends because something went wrong.\\nTypeError: <withheld>");
    process.exit(1);
  });
  appendFileSync(join(__dirname, "starts"), homeFolder + " " + homedir() + " " + port + "\\n");
  const end = () => process.exit(0);
  const json = (value) => [200, {}, JSON.stringify(value)];
  const [project] = readdirSync(join(homeFolder, ".claude/projects"));
  const [transcript] = readdirSync(join(homeFolder, ".claude/projects", project));
  const row = JSON.parse(readFileSync(join(homeFolder, ".claude/projects", project, transcript), "utf8"));
  const answers = {
    "/api/health": () => [200, {}, ${JSON.stringify(JSON.stringify(HEALTH))}],
    "/": () => [200, { "Content-Security-Policy": ${JSON.stringify(POLICY)} }, ${JSON.stringify(PAGE)}],
    "/assets/first.js": () => [200, { "Content-Type": "text/javascript; charset=utf-8" }, "first();"],
    "/api/stop": () => [202, { Connection: "close" }, "{}"],
    "/api/reading": () => json({ activity: "following" }),
    ["/api/sessions/" + row.sessionId]: () =>
      json({ title: row.customTitle, running: markers(homeFolder).includes(process.pid + ".json") ? "running" : "notRunning" }),
  };
  const pages = [];
  const server = createServer((request, response) => {
    if (request.url === "/api/events") {
      response.writeHead(200, { "Content-Type": "text/event-stream", Connection: "close" }).flushHeaders();
      pages.push(response);
      return;
    }
    const [status, headers, body] = answers[request.url]();
    response.writeHead(status, headers).end(body);
    if (request.url === "/api/stop" && request.method === "POST") {
      pages.forEach((page) => page.end());
      server.close(end);
    }
  });
  process.on("SIGTERM", end);
  server.listen(port, "127.0.0.1", () => write(process.stdout, "claude-lens listens on http://127.0.0.1:" + server.address().port));
};`;

// Agrees to stop only when the check has seen that its stream of events is cut, because the check closes its side then.
const ANSWER = "response.writeHead(status, headers).end(body);";
const CUT_BEFORE_ANSWER = `
    if (request.url === "/api/stop") {
      const [page] = pages.splice(0);
      page.socket.on("close", () => {
        response.writeHead(status, headers).end(body);
        server.close(end);
      });
      page.socket.end();
      return;
    }
    ${ANSWER}`;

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
  ["lacks a script of its page", '"/assets/first.js": () => [200', '"/assets/first.js": () => [404'],
  ["sends a script as something else", "text/javascript", "text/plain"],
  ["refuses to stop", "[202", "[403"],
  ["fails when a request stops it", "server.close(end)", "server.close(() => process.exit(1))"],
  ["does not end when a request stops it", "server.close(end)", "0"],
  ["fails at a signal", '"SIGTERM", end', '"SIGTERM", () => process.exit(1)'],
  ["does not end at a signal", '"SIGTERM", end', '"SIGTERM", () => {}'],
  ["reads no transcript", "title: row.customTitle", "title: null"],
  ["does not see that a session runs", '? "running"', '? "notRunning"'],
  ["cannot read at all", 'activity: "following"', 'activity: "paused"'],
  ["sends no events", '"text/event-stream"', '"text/plain"'],
  ["cuts the events at a stop", "page.end()", "page.destroy()"],
  ["cuts the events before it agrees to stop", ANSWER, CUT_BEFORE_ANSWER],
  ["writes a text to the console", "console.log = ", "console.other = "],
  [
    "writes an error as it is",
    'on("uncaughtException", () => {',
    'on("uncaughtException", (error) => { console.error(error);',
  ],
  ["goes on after an error that nothing catches", "    process.exit(1);", "    end();"],
  ["ends when nobody reads what it writes", 'process.stderr.on("error", () => {});', ""],
  ["writes more than its address", "const end = ", 'write(process.stdout, "The oven is on."); const end = '],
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
  expect(starts).toHaveLength(4);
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
  ["reads no transcript", "a wrong session"],
  ["does not see that a session runs", "a wrong session"],
  ["cannot read at all", "a wrong session"],
  ["sends no events", "sends no events"],
  ["cuts the events at a stop", "cut the stream"],
  ["cuts the events before it agrees to stop", "cut the stream"],
  ["writes a text to the console", "something else than it should after an error"],
  ["writes an error as it is", "something else than it should after an error"],
  ["goes on after an error that nothing catches", "ended with code 0 after an error"],
  ["ends when nobody reads what it writes", "ended with code 1 after nobody reads"],
  ["writes more than its address", "something else than it should after a request"],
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
