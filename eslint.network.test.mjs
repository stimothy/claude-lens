import { ESLint } from "eslint";
import typescript from "typescript-eslint";
import { expect, test } from "vitest";

import { networkRules, storageEventRules } from "./eslint.network.mjs";

const COMPONENT = "packages/web/src/sessions/session-list.tsx";
const ADAPTER = "packages/web/src/api/http-api.ts";
const LEADER_LOCK = "packages/web/src/live/browser/browser-leader-lock.ts";
const PAGE_CHANNEL = "packages/web/src/live/browser/browser-page-channel.ts";
const EVENT_SOURCE = "packages/web/src/live/browser/browser-event-source.ts";
const THEME_CHOICES = "packages/web/src/theme/local-storage-theme-choices.ts";

const linter = new ESLint({
  overrideConfigFile: true,
  overrideConfig: [
    { files: ["**/*.{ts,tsx}"], languageOptions: { parser: typescript.parser } },
    networkRules,
    storageEventRules,
  ],
});

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed.
await refusalsOf(COMPONENT, "const answer = 7;");

test.each([
  'fetch("/api/sessions");',
  "const send = fetch;",
  'new EventSource("/api/events");',
  'new BroadcastChannel("claude-lens");',
  "new XMLHttpRequest();",
  'new WebSocket("ws://127.0.0.1");',
  'new WebTransport("https://127.0.0.1");',
  "new RTCPeerConnection();",
  'new Worker("/worker.js");',
  'new SharedWorker("/worker.js");',
  'window.fetch("/api/sessions");',
  'window["fetch"]("/api/sessions");',
  'globalThis.fetch("/api/sessions");',
  'new self.EventSource("/api/events");',
  "const { fetch: send } = window;",
  'navigator.sendBeacon("/api/stop");',
  'navigator.locks.request("claude-lens", run);',
  'window.navigator.locks.request("claude-lens", run);',
  "const { locks } = navigator;",
  'navigator.serviceWorker.register("/worker.js");',
])("the web app may not hold: %s", async (code) => {
  const refusals = await refusalsOf(COMPONENT, code);

  expect(refusals).toEqual([expect.stringContaining("through the ports Api and LiveUpdates")]);
});

test.each([
  "packages/web/src/main.tsx",
  "packages/web/src/api/api.ts",
  "packages/web/src/live/live-updates.ts",
  "packages/web/src/live/sharing/shared-live-updates.ts",
  "packages/web/src/live/browser/browser-event-source.test.ts",
  "packages/web/src/api/http-api.test.ts",
  "packages/web/src/api/api-in-memory.test-helper.ts",
  "packages/web/src/sessions/sessions-page.stories.tsx",
  "packages/web/.storybook/preview.ts",
])("%s may not reach the server by itself", async (file) => {
  const refusals = await refusalsOf(file, 'fetch("/api/sessions");');

  expect(refusals).toHaveLength(1);
});

test.each([
  [COMPONENT, 'window.addEventListener("storage", listen);'],
  [COMPONENT, "addEventListener(`storage`, listen);"],
  [COMPONENT, 'const CHANGE = "storage"; window.addEventListener(CHANGE, listen);'],
  [COMPONENT, "window.onstorage = listen;"],
  [COMPONENT, "onstorage = listen;"],
  [COMPONENT, 'window["onstorage"] = listen;'],
  [COMPONENT, "window[`onstorage`] = listen;"],
  [COMPONENT, 'Reflect.set(window, "onstorage", listen);'],
  [PAGE_CHANNEL, 'window.addEventListener("storage", listen);'],
  ["packages/web/src/theme/theme-switch.stories.tsx", 'window.dispatchEvent(new Event("storage"));'],
  ["packages/web/src/first-script.ts", 'window.addEventListener("storage", listen);'],
])("%s may not hear of another page by: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual([expect.stringContaining("Only the adapter of ThemeChoices listens to the storage event")]);
});

test("the adapter of the theme may listen to the storage event and to nothing else of another page", async () => {
  const refusals = await refusalsOf(
    THEME_CHOICES,
    'window.addEventListener("storage", listen); new BroadcastChannel("theme");',
  );

  expect(refusals).toEqual([expect.stringContaining("through the ports Api and LiveUpdates")]);
});

test.each([
  [ADAPTER, "const send = (address: string): Promise<Response> => fetch(address);"],
  [LEADER_LOCK, "navigator.locks.request(name, run);"],
  [PAGE_CHANNEL, "new BroadcastChannel(name);"],
  [EVENT_SOURCE, 'new EventSource("/api/events");'],
  [COMPONENT, "api.sessions(place); queryClient.fetchQuery(question); document.hidden; navigator.language;"],
  [COMPONENT, 'localStorage.getItem("storage of bread"); const storage = 1;'],
  ["packages/server/src/http-server/node-http-server.ts", 'new Worker("worker.js"); emitter.on("storage", listen);'],
])("%s may hold: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual([]);
});

async function refusalsOf(file, code) {
  const [{ messages }] = await linter.lintText(code, { filePath: file });

  return messages.map(({ message }) => message);
}
