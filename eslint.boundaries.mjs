// The import boundaries between packages, topics and layers, as docs/design/0004-workspace-and-checks.md describes them.

const CONTRACT = "@claude-lens/contract";
const SERVER = "@claude-lens/server";

// A topic may import only the topics above it, so topics can never import each other in a circle.
const SERVER_TOPICS = [
  "configuration",
  "database",
  "pricing",
  // The history knows nothing of the transcripts: ingestion turns what they say into what the sessions keep.
  "sessions",
  "transcripts",
  "live",
  // Nothing imports ingestion, so it stays last.
  "ingestion",
];

const LAYERS = ["controller", "service", "repository"];
const TESTS = ["unit-test", "integration-test", "test-helper"];

const TOPIC = { element: { type: "topic" } };
const START_UP = { element: { type: "package", captured: { package: "server" } } };
const DATA_LAYER = { element: { type: "topic", captured: { topic: "database" } } };

/** Tells eslint-plugin-boundaries which part of the project each file belongs to. */
export const boundarySettings = {
  "import/resolver": { node: { extensions: [".ts", ".tsx", ".js", ".mjs"] } },
  "boundaries/legacy-templates": false,
  "boundaries/dependency-nodes": ["import", "export", "dynamic-import", "require"],
  "boundaries/elements": [
    // The files directly in src/ belong to no topic: they are the start-up code.
    { type: "topic", pattern: "packages/server/src/*", capture: ["topic"], partialMatch: false },
    { type: "package", pattern: "packages/*", capture: ["package"], partialMatch: false },
  ],
  "boundaries/files": [
    // The plugin compares only files that have a category, so every file gets this one beside its own.
    { category: "source", pattern: "packages/*/src/**" },
    { category: "entry", pattern: "packages/server/src/*/index.ts" },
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
      policies: [...packagePolicies(), ...topicPolicies(), ...layerPolicies(), ...testPolicies()],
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
  return [
    { from: START_UP, allow: { to: TOPIC } },
    {
      from: TOPIC,
      allow: { to: { element: { type: "topic", captured: { topic: "{{ from.element.captured.topic }}" } } } },
    },
    ...SERVER_TOPICS.slice(1).map((topic, topicsAbove) => ({
      from: { element: { type: "topic", captured: { topic } } },
      allow: {
        to: {
          element: { type: "topic", captured: { topic: SERVER_TOPICS.slice(0, topicsAbove + 1) } },
          file: { categories: "entry" },
        },
      },
    })),
  ];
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

function testPolicies() {
  const anyTest = { file: { categories: TESTS } };
  const unitTest = { file: { categories: "unit-test" } };

  return [
    { from: { ...TOPIC, ...anyTest }, allow: { to: topicFile("test-helper") } },
    refuse(
      { file: { categories: { noneOf: TESTS } } },
      { to: anyTest },
      "Only a test imports a test or a test helper.",
    ),
    refuse(unitTest, { to: DATA_LAYER }, "Only an integration test reaches the database."),
    refuse(unitTest, { dependency: { source: "node:sqlite" } }, "Only an integration test reaches the database."),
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
