// Keeps the ways in which a page can reach a server or hear of another page in the adapters of the web app, as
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

// The event with which the browser tells a page that another one has written to the storage that they share, and the property
// that takes a listener for it.
const STORAGE_EVENT = "storage";
const STORAGE_LISTENER = `on${STORAGE_EVENT}`;
// Follows a choice of the theme that another page has made. This is the one exception to the port LiveUpdates.
const THEME_ADAPTER = [
  "packages/web/src/theme/local-storage-theme-choices.ts",
  "packages/web/src/theme/local-storage-theme-choices.test.ts",
];

const noStorageEvent = {
  meta: {
    type: "problem",
    schema: [],
    messages: {
      storageEvent:
        "Only the adapter of ThemeChoices listens to the storage event. Everything else hears of the other pages through the port LiveUpdates.",
    },
  },
  create(context) {
    const refuse = (node, text, ...refused) => {
      if (refused.includes(text)) {
        context.report({ node, messageId: "storageEvent" });
      }
    };

    // Both names are refused as a text wherever they stand, because they can come to a listener through a constant.
    return {
      Literal: (node) => refuse(node, node.value, STORAGE_EVENT, STORAGE_LISTENER),
      TemplateElement: (node) => refuse(node, node.value.cooked, STORAGE_EVENT, STORAGE_LISTENER),
      Identifier: (node) => refuse(node, node.name, STORAGE_LISTENER),
    };
  },
};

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

/** Refuses the storage event everywhere in the web app but in the adapter that follows a choice of the theme. */
export const storageEventRules = {
  files: ["packages/web/**/*.{ts,tsx}"],
  ignores: THEME_ADAPTER,
  plugins: { "web-app": { rules: { "no-storage-event": noStorageEvent } } },
  rules: { "web-app/no-storage-event": "error" },
};
