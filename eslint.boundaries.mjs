// The import boundaries between packages, topics and layers, as docs/design/0004-workspace-and-checks.md describes them.

const CONTRACT = "@claude-lens/contract";
const SERVER = "@claude-lens/server";

// A topic may import only the topics above it, so topics can never import each other in a circle.
const SERVER_TOPICS = [
  // Says what may be shown and logged, so every topic may use it, and it imports none.
  "disclosure",
  "configuration",
  // Stands above every topic with a controller, because a controller may use what the server shares.
  "http-server",
  "database",
  "pricing",
  // Reads a file that can hold secrets, so it stands where it can reach little.
  "claude-settings",
  // The history knows nothing of the transcripts: ingestion turns what they say into what the sessions keep.
  "sessions",
  "transcripts",
  "live",
  // Nothing imports ingestion, so it stays last.
  "ingestion",
];

// The same for the topics of the web app: every part takes its look from the first one, and the pages stand in the frame,
// which knows no page.
const WEB_TOPICS = [
  "look",
  "theme",
  "frame",
  "figures",
  "charts",
  "api",
  "live",
  "connection",
  "reading",
  "sessions",
  "settings",
];

// The same for the topics of the command line: the commands know how a server is found and started in the background and
// how a page is opened, and none of these knows a command.
const CLI_TOPICS = ["running-server", "background", "browser", "commands"];

// The HTTP library, and the adapter that ties it to Node.js.
const HTTP_LIBRARY = ["hono", "hono/**"];
const HTTP_ADAPTER = ["@hono/**"];

// The library that checks the answers of the server in the web app.
const CHECKING_LIBRARY = ["zod", "zod/**"];

// The library that draws the charts of the web app.
const CHART_LIBRARY = ["recharts", "recharts/**"];

const LAYERS = ["controller", "service", "repository"];
const TESTS = ["unit-test", "integration-test", "test-helper"];

const TOPIC = { element: { type: "topic" } };
const START_UP = { element: { type: "package", captured: { package: "server" } } };
const WEB_TOPIC = { element: { type: "web-topic" } };
const WEB_START_UP = { element: { type: "package", captured: { package: "web" } } };
const CLI_TOPIC = { element: { type: "cli-topic" } };
const CLI_START_UP = { element: { type: "package", captured: { package: "cli" } } };
const DATA_LAYER = { element: { type: "topic", captured: { topic: "database" } } };

/** Tells eslint-plugin-boundaries which part of the project each file belongs to. */
export const boundarySettings = {
  "import/resolver": { node: { extensions: [".ts", ".tsx", ".js", ".mjs"] } },
  "boundaries/legacy-templates": false,
  "boundaries/dependency-nodes": ["import", "export", "dynamic-import", "require"],
  "boundaries/elements": [
    // The files directly in src/ belong to no topic: they are the start-up code.
    { type: "topic", pattern: "packages/server/src/*", capture: ["topic"], partialMatch: false },
    { type: "web-topic", pattern: "packages/web/src/*", capture: ["topic"], partialMatch: false },
    { type: "cli-topic", pattern: "packages/cli/src/*", capture: ["topic"], partialMatch: false },
    // A pattern reaches into a folder whose name starts with a dot only when it names it. The brackets keep the plugin
    // from taking the name for that of a file.
    { type: "package", pattern: "packages/*/[.]storybook", capture: ["package"], partialMatch: false },
    { type: "package", pattern: "packages/*", capture: ["package"], partialMatch: false },
  ],
  "boundaries/files": [
    // The plugin compares only files that have a category, so every file gets this one beside its own.
    { category: "source", pattern: "packages/*/src/**" },
    { category: "entry", pattern: "packages/server/src/*/index.ts" },
    { category: "entry", pattern: "packages/web/src/*/index.ts" },
    { category: "entry", pattern: "packages/cli/src/*/index.ts" },
    { category: "story", pattern: "packages/web/src/**/*.stories.tsx" },
    // The one file of the web app that sets up the library with which answers are checked.
    { category: "checking-setup", pattern: "packages/web/src/api/answers/zod.ts" },
    { category: "storybook", pattern: "packages/web/.storybook/*" },
    ...LAYERS.map((layer) => ({ category: layer, pattern: `packages/server/src/*/**/*-${layer}.ts` })),
    { category: "unit-test", pattern: "packages/*/src/**/!(*.integration).test.{ts,tsx}" },
    { category: "integration-test", pattern: "packages/*/src/**/*.integration.test.{ts,tsx}" },
    { category: "test-helper", pattern: "packages/*/src/**/*.test-helper.{ts,tsx}" },
  ],
};

/** Allows the imports that the architecture asks for and refuses every other one. The last policy that matches wins. */
export const boundaryRules = {
  "boundaries/dependencies": [
    "error",
    {
      default: "disallow",
      checkAllOrigins: true,
      checkInternals: true,
      checkUnknownLocals: true,
      policies: [
        ...packagePolicies(),
        ...topicPolicies(),
        ...layerPolicies(),
        ...httpPolicies(),
        ...testPolicies(),
        ...webPolicies(),
        ...cliPolicies(),
      ],
    },
  ],
};

function packagePolicies() {
  return [
    { allow: { to: { module: { origin: ["external", "core"] } } } },
    {
      from: { element: { type: "package" } },
      allow: { to: { element: { type: "package", captured: { package: "{{ from.element.captured.package }}" } } } },
    },
    {
      disallow: { dependency: { source: ["@claude-lens/**"] } },
      message: "This package may not import {{ dependency.source }}.",
    },
    { from: packages("server", "web", "cli"), allow: { dependency: { source: CONTRACT } } },
    { from: TOPIC, allow: { dependency: { source: CONTRACT } } },
    { from: packages("cli"), allow: { dependency: { source: SERVER } } },
    {
      from: packages("contract"),
      disallow: { to: { module: { origin: ["external", "core"] } } },
      message: "The contract package holds plain types and imports nothing.",
    },
  ];
}

function topicPolicies() {
  return [{ from: START_UP, allow: { to: TOPIC } }, ...topicsInOrder("topic", SERVER_TOPICS)];
}

function layerPolicies() {
  const controller = topicFile("controller");
  const service = topicFile("service");
  const repository = topicFile("repository");
  const entry = topicFile("entry");
  const withoutLayer = topicFile({ noneOf: [...LAYERS, "entry", ...TESTS] });
  const aboveTheDataLayer = {
    element: { type: "topic", captured: { topic: "!database" } },
    file: { categories: { noneOf: ["repository", ...TESTS] } },
  };

  return [
    refuse(aboveTheDataLayer, { to: DATA_LAYER }, "Only a repository reaches the database."),
    refuse(aboveTheDataLayer, { dependency: { source: "node:sqlite" } }, "Only a repository reaches the database."),
    refuse(controller, { to: repository }, "A controller reaches a repository only through a service."),
    refuse(service, { to: controller }, "A service imports no controller."),
    refuse(repository, { to: [controller, service] }, "A repository imports no layer above it."),
    refuse(withoutLayer, { to: [controller, service, repository] }, "A file that names no layer imports none."),
    refuse(entry, { to: [controller, repository] }, "An entry file hands out no controller and no repository."),
    refuse(
      [repository, withoutLayer],
      { to: entry, dependency: { specifiers: "*Service" } },
      "Only a controller or a service imports the service of another topic.",
    ),
  ];
}

function httpPolicies() {
  const anywhere = { element: { type: ["package", "topic", "web-topic", "cli-topic"] } };
  const httpServer = { element: { type: "topic", captured: { topic: "http-server" } } };

  return [
    refuse(
      anywhere,
      { dependency: { source: [...HTTP_LIBRARY, ...HTTP_ADAPTER] } },
      "Only a controller and the topic http-server import the HTTP library, and only that topic its adapter.",
    ),
    { from: httpServer, allow: { dependency: { source: [...HTTP_LIBRARY, ...HTTP_ADAPTER] } } },
    { from: topicFile("controller"), allow: { dependency: { source: HTTP_LIBRARY } } },
  ];
}

function testPolicies() {
  const anyTest = { file: { categories: TESTS } };
  const unitTest = { file: { categories: "unit-test" } };
  const integrationTest = { file: { categories: "integration-test" } };

  return [
    { from: { ...TOPIC, ...anyTest }, allow: { to: topicFile("test-helper") } },
    refuse(
      { file: { categories: { noneOf: TESTS } } },
      { to: anyTest },
      "Only a test imports a test or a test helper.",
    ),
    refuse(unitTest, { to: DATA_LAYER }, "Only an integration test reaches the database."),
    refuse(unitTest, { dependency: { source: "node:sqlite" } }, "Only an integration test reaches the database."),
    refuse(
      integrationTest,
      { dependency: { specifiers: "MadeUpClock" } },
      "A step of this clock waits for nothing real. Use ServerClock, or wait for what the code does next.",
    ),
  ];
}

function webPolicies() {
  const web = [WEB_START_UP, WEB_TOPIC];
  const withoutStorybook = { file: { categories: { noneOf: ["story", "test-helper", "storybook"] } } };

  return [
    { from: WEB_START_UP, allow: { to: WEB_TOPIC } },
    { from: WEB_TOPIC, allow: { dependency: { source: CONTRACT } } },
    ...topicsInOrder("web-topic", WEB_TOPICS),
    {
      from: { ...WEB_TOPIC, file: { categories: ["story", ...TESTS] } },
      allow: { to: { ...WEB_TOPIC, file: { categories: "test-helper" } } },
    },
    refuse(web, { to: { module: { origin: "core" } } }, "The web app runs in the browser, which has no Node.js."),
    refuse(
      web.map((part) => ({ ...part, ...withoutStorybook })),
      { dependency: { source: ["storybook/**", "@storybook/**"] } },
      "Only a story or a test helper imports Storybook.",
    ),
    refuse(web, { dependency: { source: CHECKING_LIBRARY } }, "Import z from the file zod.ts of the topic api."),
    {
      from: { ...WEB_TOPIC, file: { categories: "checking-setup" } },
      allow: { dependency: { source: CHECKING_LIBRARY } },
    },
    refuse(
      web,
      { dependency: { source: CHART_LIBRARY } },
      "Only the topic charts imports the library that draws them.",
    ),
    {
      from: { element: { type: "web-topic", captured: { topic: "charts" } } },
      allow: { dependency: { source: CHART_LIBRARY } },
    },
    refuse(
      web.map((part) => ({ ...part, file: { categories: { noneOf: ["story", ...TESTS] } } })),
      { to: { file: { categories: ["story", ...TESTS] } } },
      "Only a story or a test imports a story, a test or a test helper.",
    ),
  ];
}

function cliPolicies() {
  return [
    { from: CLI_START_UP, allow: { to: CLI_TOPIC } },
    { from: CLI_TOPIC, allow: { dependency: { source: [CONTRACT, SERVER] } } },
    ...topicsInOrder("cli-topic", CLI_TOPICS),
    {
      from: { ...CLI_TOPIC, file: { categories: TESTS } },
      allow: { to: { ...CLI_TOPIC, file: { categories: "test-helper" } } },
    },
    refuse(
      [CLI_START_UP, CLI_TOPIC].map((part) => ({ ...part, file: { categories: { noneOf: TESTS } } })),
      { to: { file: { categories: TESTS } } },
      "Only a test imports a test or a test helper.",
    ),
  ];
}

/** Lets a topic import every file of its own, and of the topics above it in the list the entry file. */
function topicsInOrder(type, topics) {
  return [
    {
      from: { element: { type } },
      allow: { to: { element: { type, captured: { topic: "{{ from.element.captured.topic }}" } } } },
    },
    ...topics.slice(1).map((topic, topicsAbove) => ({
      from: { element: { type, captured: { topic } } },
      allow: {
        to: {
          element: { type, captured: { topic: topics.slice(0, topicsAbove + 1) } },
          file: { categories: "entry" },
        },
      },
    })),
  ];
}

function packages(...names) {
  return { element: { type: "package", captured: { package: names } } };
}

function topicFile(categories) {
  return { ...TOPIC, file: { categories } };
}

function refuse(from, dependency, message) {
  return { from, disallow: dependency, message };
}
