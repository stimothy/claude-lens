// Holds that a story which loads an installed package while it runs fails. Such a story cannot stand among the stories,
// because it would fail. This test therefore calls the hooks of the setup file itself, as Vitest does before and after each
// run of a story.

import { performance } from "node:perf_hooks";
import { afterEach, expect, test, vi } from "vitest";

const PROJECT = "http://localhost:63315/@fs/project";
const OWN_FILE = `${PROJECT}/packages/web/src/app.tsx`;
const RENDERER = `${PROJECT}/node_modules/@storybook/react/dist/client.js?v=1`;
const PREPARED = `${PROJECT}/node_modules/.cache/storybook/11.1.0/a1/sb-vitest/vitest/33/deps/react-dom_client.js?v=1`;

const hooks = vi.hoisted(() => ({}));
vi.mock("vitest", async (importOriginal) => ({
  ...(await importOriginal()),
  beforeEach: (hook) => (hooks.beforeRun = hook),
  afterEach: (hook) => (hooks.afterRun = hook),
}));

// Loaded here and not above, because the imports are sorted and this one needs the hooks to be replaced first.
await import("./packages/web/.storybook/late-packages.ts");

afterEach(() => vi.restoreAllMocks());

test("a run that loads an installed package fails and names it without the folder it lies in", () => {
  const run = startRun();

  run.load(OWN_FILE, RENDERER, PREPARED);

  expect(run.end).toThrow("its time limit: @storybook/react/dist/client.js, react-dom_client.js. Have packages/web");
});

test("a run may load the app's own files", () => {
  const run = startRun();

  run.load(OWN_FILE);

  expect(run.end).not.toThrow();
});

test("what was loaded before the run does not count", () => {
  const run = startRun({ loadedBefore: [PREPARED] });

  expect(run.end).not.toThrow();
});

test("a run that has failed is not blamed for what Storybook loads to report it", () => {
  const run = startRun();

  run.fail();
  run.load(RENDERER);

  expect(run.end).not.toThrow();
});

test("a failure of the first run does not excuse the second one", () => {
  const run = startRun({ errors: [new Error("from the first run")] });

  run.load(RENDERER);

  expect(run.end).toThrow("@storybook/react");
});

function startRun({ loadedBefore = [], errors = [] } = {}) {
  let loaded = loadedBefore;
  vi.spyOn(performance, "clearResourceTimings").mockImplementation(() => (loaded = []));
  vi.spyOn(performance, "getEntriesByType").mockImplementation(() => loaded.map((name) => ({ name })));
  const context = { task: { result: { errors } } };
  hooks.beforeRun(context);

  return {
    load: (...addresses) => loaded.push(...addresses),
    fail: () => errors.push(new Error("from this run")),
    end: () => hooks.afterRun(context),
  };
}
