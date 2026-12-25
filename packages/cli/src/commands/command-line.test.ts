import { expect, test } from "vitest";

import { readCommandLine, Wish } from "./command-line";

test.each<[string, Wish]>([
  ["start", { command: "start", detached: false, port: undefined }],
  ["start --port 4000", { command: "start", detached: false, port: 4000 }],
  ["--port=4000 start", { command: "start", detached: false, port: 4000 }],
  ["start --port 0", { command: "start", detached: false, port: 0 }],
  ["start --detached", { command: "start", detached: true, port: undefined }],
  ["start --detached --port 4000", { command: "start", detached: true, port: 4000 }],
  ["stop", { command: "stop" }],
  ["status", { command: "status" }],
  ["open", { command: "open" }],
  ["--help", { command: "help" }],
  ["start --help", { command: "help" }],
])("claude-lens %s is understood", (line: string, wish: Wish): void => {
  expect(readCommandLine(line.split(" "))).toEqual(wish);
});

test("without a command there is nothing to do and nothing wrong to name", (): void => {
  expect(readCommandLine([])).toEqual({ command: "none", problem: null });
});

test.each([
  "restart",
  "--port 4000",
  "start now",
  "start --detach",
  "start --port",
  "start --detached=no",
  "--detached",
  "start --port -1",
  "stop --port 4000",
  "stop --detached",
  "status --port 0",
  "status --detached",
  "open --port 4000",
  "open --detached",
  "open 4000",
  "status --help=yes",
])("claude-lens %s is not understood", (line: string): void => {
  expect(readCommandLine(line.split(" "))).toEqual({
    command: "none",
    problem: `claude-lens does not understand "${line}".`,
  });
});

test.each<[string, string]>([
  ["1023", "has to be a whole number from 1024 to 65535"],
  ["", "has to be a whole number from 1024 to 65535"],
  ["0x1000", "has to be a whole number from 1024 to 65535"],
  ["4000\n", "has to be a whole number from 1024 to 65535"],
  ["6000", "cannot be 6000, because browsers open no page at that port"],
])("a start on the port '%s' is refused", (port: string, problem: string): void => {
  expect(readCommandLine(["start", `--port=${port}`])).toEqual({
    command: "none",
    problem: `The option --port ${problem}. With 0, the system chooses a free port.`,
  });
});
