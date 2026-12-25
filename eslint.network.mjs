// Keeps the ways in which a page can reach a server or another page in the adapters of the web app, as
// docs/design/0010-web-app.md describes. It stops an accident and not an author who means to get around it: what stops a
// page from reaching another address is its content security policy.

const THROUGH_THE_PORTS =
  "Reach the server and the other pages through the ports Api and LiveUpdates, so that no component and no story does it by itself.";

// The files that may use what the others may not.
const ADAPTERS = [
  "packages/web/src/api/http-api.ts",
  "packages/web/src/live/browser/browser-event-source.ts",
  "packages/web/src/live/browser/browser-leader-lock.ts",
  "packages/web/src/live/browser/browser-page-channel.ts",
];

const WAYS_OUT = [
  "BroadcastChannel",
  "EventSource",
  "RTCPeerConnection",
  "SharedWorker",
  "WebSocket",
  "WebTransport",
  "Worker",
  "XMLHttpRequest",
  "fetch",
];
const GLOBAL_OBJECTS = ["globalThis", "self", "window"];
// Refused on every object, because the navigator can be reached through others.
const WAYS_OUT_OF_THE_NAVIGATOR = ["locks", "sendBeacon", "serviceWorker"];

/** Refuses the ways out of a page everywhere in the web app but in its adapters, also in stories and tests. */
export const networkRules = {
  files: ["packages/web/**/*.{ts,tsx}"],
  ignores: ADAPTERS,
  rules: {
    "no-restricted-globals": ["error", ...WAYS_OUT.map((name) => ({ name, message: THROUGH_THE_PORTS }))],
    "no-restricted-properties": [
      "error",
      ...GLOBAL_OBJECTS.flatMap((object) =>
        WAYS_OUT.map((property) => ({ object, property, message: THROUGH_THE_PORTS })),
      ),
      ...WAYS_OUT_OF_THE_NAVIGATOR.map((property) => ({ property, message: THROUGH_THE_PORTS })),
    ],
  },
};
