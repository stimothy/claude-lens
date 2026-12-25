import { expect, test } from "vitest";

import { readServerHealth } from "./read-server-health";
import { ServerHealth } from "@claude-lens/contract";

const HEALTH: ServerHealth = {
  name: "claude-lens",
  build: "0123456789ab",
  startedAt: "2026-12-24T13:20:00.000Z",
  processId: 4711,
  webApp: "ready",
};

test.each<[string, object]>([
  ["a build", HEALTH],
  ["no build and no web app", { ...HEALTH, build: null, webApp: "missing" }],
])("the health of a server with %s is read", (_name: string, health: object): void => {
  expect(readServerHealth(JSON.stringify(health))).toEqual(health);
});

test("a field that a newer server has added is passed over", (): void => {
  expect(readServerHealth(JSON.stringify({ ...HEALTH, sessions: 3 }))).toEqual(HEALTH);
});

test.each<[string, string]>([
  ["is no JSON", "<html>"],
  ["is no object", "[]"],
  ["has another name", JSON.stringify({ ...HEALTH, name: "other" })],
  ["has a number for a build", JSON.stringify({ ...HEALTH, build: 12 })],
  ["has a control character in the build", JSON.stringify({ ...HEALTH, build: "\u001b[31m456789a" })],
  ["has a line break behind the build", JSON.stringify({ ...HEALTH, build: "0123456789ab\n" })],
  ["lacks the start", JSON.stringify({ ...HEALTH, startedAt: undefined })],
  ["has a text for a process", JSON.stringify({ ...HEALTH, processId: "4711" })],
  ["says something unknown of the web app", JSON.stringify({ ...HEALTH, webApp: "later" })],
])("an answer that %s is the health of no server", (_name: string, text: string): void => {
  expect(readServerHealth(text)).toBeNull();
});
