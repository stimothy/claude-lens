import { expect, Mock, test, vi } from "vitest";

import { ErrorReport } from "../disclosure";
import { createApplication } from "../http-server";
import { SettingsFileReading } from "./files/settings-file";
import { LARGE_MODEL, madeUpCatalog } from "./made-up-catalog.test-helper";
import { SettingsController } from "./settings-controller";
import { SettingsService } from "./settings-service";
import { HistorySize, ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

const PORT = 4711;
const HISTORY: HistorySize = { databaseInBytes: 5000, logInBytes: 300 };
const SECRET = "SECRET";

test("a page is told what the file sets, what follows for each model, and how large the history is", async (): Promise<void> => {
  const settings: unknown = {
    autoCompactWindow: 500_000,
    modelSettings: { "my-gateway-opus": { autoCompactWindow: 300_000 } },
    env: {
      CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "50",
      CLAUDE_CODE_DISABLE_1M_CONTEXT: "1",
      CLAUDE_CODE_MAX_CONTEXT_TOKENS: "300000",
      DISABLE_COMPACT: "1",
      DISABLE_AUTO_COMPACT: "maybe",
      CLAUDE_CODE_AUTO_COMPACT_WINDOW: "large",
    },
  };

  const { autoCompact, history }: SettingsOverview = await overviewOf(textFile(JSON.stringify(settings)));

  expect(history).toEqual(HISTORY);
  expect(autoCompact).toEqual({
    file: "read",
    valuesNotUnderstood: 2,
    unknownModels: 1,
    turnedOffBy: ["DISABLE_COMPACT"],
    isExtendedContextOff: true,
    percentageOfWindow: 50,
    assumedContextWindowInTokens: 300_000,
    models: expect.any(Array) as unknown,
  });
  expect(autoCompact.models[0]).toEqual({
    id: LARGE_MODEL,
    name: `The model ${LARGE_MODEL}`,
    hasSuffix: false,
    contextWindowInTokens: 200_000,
    windowInTokens: null,
    source: "off",
    adjustment: null,
    defaultWindow: { tokens: 400_000, readOn: "2020-06-01" },
    percentageApplies: null,
  } satisfies ModelAutoCompact);
});

test("a page is told for each model whether the percentage applies and whether its window was changed", async (): Promise<void> => {
  const settings: unknown = { autoCompactWindow: 300_000, env: { CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: "50" } };

  const { autoCompact }: SettingsOverview = await overviewOf(textFile(JSON.stringify(settings)));

  expect(
    autoCompact.models.map(({ adjustment, percentageApplies }: ModelAutoCompact): unknown[] => [
      adjustment,
      percentageApplies,
    ]),
  ).toEqual([
    [null, "yes"],
    ["cutToContextWindow", "yes"],
    [null, "yes"],
    ["cutToContextWindow", "notKnown"],
    [null, "notKnown"],
  ]);
});

test("switches that are set to off are told like switches that are not set", async (): Promise<void> => {
  const settings: unknown = {
    autoCompactEnabled: true,
    env: { DISABLE_AUTO_COMPACT: "0", DISABLE_COMPACT: "0", CLAUDE_CODE_DISABLE_1M_CONTEXT: "0" },
  };

  const switchedOff: SettingsOverview = await overviewOf(textFile(JSON.stringify(settings)));

  expect(switchedOff).toEqual(await overviewOf(textFile("{}")));
});

test.each<[SettingsOverview["autoCompact"]["file"], SettingsFileReading, Partial<ModelAutoCompact>]>([
  ["missing", { state: "missing" }, { windowInTokens: 400_000, source: "default" }],
  ["notJson", textFile("{"), { windowInTokens: 400_000, source: "default" }],
  ["otherShape", textFile("[]"), { windowInTokens: 400_000, source: "default" }],
  ["unreadable", { state: "unreadable" }, { windowInTokens: null, source: "notKnown" }],
  ["doubtful", textFile('{"autoCompactWindow":50000}'), { windowInTokens: null, source: "notKnown" }],
])(
  "a file that is %s says so, and the figures of the catalog and of the history stand",
  async (file: string, reading: SettingsFileReading, model: Partial<ModelAutoCompact>): Promise<void> => {
    const { autoCompact, history }: SettingsOverview = await overviewOf(reading);

    expect(autoCompact.file).toBe(file);
    expect(autoCompact.models[0]).toMatchObject({ ...model, defaultWindow: { tokens: 400_000 } });
    expect(history).toEqual(HISTORY);
  },
);

test.each<[string, string]>([
  ["beside the variables that are known", JSON.stringify({ env: { ANTHROPIC_API_KEY: SECRET, [SECRET]: "1" } })],
  ["beside the settings that are known", JSON.stringify({ apiKeyHelper: SECRET, [SECRET]: { [SECRET]: SECRET } })],
  ["as the name of a model", JSON.stringify({ modelSettings: { [SECRET]: { autoCompactWindow: 200_000 } } })],
  [
    "in the entry of a model",
    JSON.stringify({ modelSettings: { [LARGE_MODEL]: { [SECRET]: SECRET, effortLevel: SECRET } } }),
  ],
  [
    "as the text of a variable that is known",
    JSON.stringify({ env: { CLAUDE_CODE_AUTO_COMPACT_WINDOW: SECRET, DISABLE_COMPACT: SECRET } }),
  ],
  [
    "under the names that are known",
    JSON.stringify({
      autoCompactEnabled: SECRET,
      autoCompactWindow: { [SECRET]: SECRET },
      modelSettings: { [LARGE_MODEL]: { autoCompactWindow: SECRET } },
      env: {
        CLAUDE_CODE_AUTO_COMPACT_WINDOW: SECRET,
        CLAUDE_AUTOCOMPACT_PCT_OVERRIDE: SECRET,
        DISABLE_AUTO_COMPACT: SECRET,
        DISABLE_COMPACT: [SECRET],
        CLAUDE_CODE_DISABLE_1M_CONTEXT: SECRET,
        CLAUDE_CODE_MAX_CONTEXT_TOKENS: SECRET,
      },
    }),
  ],
  ["in place of the groups that are known", JSON.stringify({ modelSettings: [SECRET], env: SECRET })],
  ["in place of the settings", JSON.stringify([SECRET])],
  ["in a file that is no JSON", SECRET],
  ["in a file that breaks off", `{"env":{"ANTHROPIC_API_KEY":"${SECRET}"},`],
])("a secret %s reaches neither the answer nor the log", async (_place: string, text: string): Promise<void> => {
  const report: Mock<ErrorReport> = vi.fn();

  const answer: Response = await ask(textFile(text), report);

  expect(answer.status).toBe(200);
  expect(await answer.text()).not.toContain(SECRET);
  expect(report).not.toHaveBeenCalled();
});

function textFile(text: string): SettingsFileReading {
  return { state: "read", text };
}

async function overviewOf(reading: SettingsFileReading): Promise<SettingsOverview> {
  const answer: Response = await ask(reading);

  return (await answer.json()) as SettingsOverview;
}

/** Asks the route as a page does, behind the checks of the server. */
async function ask(reading: SettingsFileReading, report: ErrorReport = (): void => undefined): Promise<Response> {
  const service = new SettingsService({
    settingsFile: { read: async (): Promise<SettingsFileReading> => Promise.resolve(reading) },
    historyFiles: { size: async (): Promise<HistorySize> => Promise.resolve(HISTORY) },
    catalog: madeUpCatalog(),
  });
  const application: ReturnType<typeof createApplication> = createApplication({
    port: PORT,
    mounts: [{ path: "/api/settings", routes: new SettingsController(service).routes() }],
    pages: new SettingsController(service).routes(),
    report,
  });

  return application.request(`http://127.0.0.1:${PORT}/api/settings`, { headers: { Host: `127.0.0.1:${PORT}` } });
}
