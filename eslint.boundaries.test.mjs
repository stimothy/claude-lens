import { ESLint } from "eslint";
import boundaries from "eslint-plugin-boundaries";
import { mkdirSync, mkdtempSync, realpathSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import typescript from "typescript-eslint";
import { afterAll, beforeAll, expect, test } from "vitest";

import { boundaryRules, boundarySettings } from "./eslint.boundaries.mjs";

// The resolver looks for the files that are imported, so these exist while the tests run.
const IMPORTED_FILES = [
  "packages/server/src/start-server.ts",
  "packages/server/src/disclosure/index.ts",
  "packages/server/src/http-server/index.ts",
  "packages/server/src/database/index.ts",
  "packages/server/src/database/open-database.ts",
  "packages/server/src/pricing/index.ts",
  "packages/server/src/pricing/catalog.ts",
  "packages/server/src/claude-settings/index.ts",
  "packages/server/src/transcripts/index.ts",
  "packages/server/src/transcripts/following/made-up-clock.test-helper.ts",
  "packages/server/src/sessions/index.ts",
  "packages/server/src/sessions/session.ts",
  "packages/server/src/sessions/session.test-helper.ts",
  "packages/server/src/sessions/session-controller.ts",
  "packages/server/src/sessions/session-repository.ts",
  "packages/server/src/sessions/session-service.ts",
  "packages/server/src/live/index.ts",
  "packages/server/src/ingestion/index.ts",
  "packages/cli/src/main.ts",
  "packages/cli/src/commands/index.ts",
  "packages/cli/src/commands/usage.ts",
  "packages/cli/src/background/index.ts",
  "packages/cli/src/background/log-file.ts",
  "packages/cli/src/browser/index.ts",
  "packages/cli/src/running-server/index.ts",
  "packages/cli/src/running-server/server-finder.ts",
  "packages/cli/src/running-server/other-server.test-helper.ts",
  "packages/web/src/routes.ts",
  "packages/web/src/look/index.ts",
  "packages/web/src/look/button.tsx",
  "packages/web/src/theme/index.ts",
  "packages/web/src/theme/theme.css",
  "packages/web/src/theme/theme-choice.ts",
  "packages/web/src/frame/index.ts",
  "packages/web/src/figures/index.ts",
  "packages/web/src/charts/index.ts",
  "packages/web/src/api/index.ts",
  "packages/web/src/api/http-api.ts",
  "packages/web/src/api/answers/zod.ts",
  "packages/web/src/live/index.ts",
  "packages/web/src/live/browser/browser-leader-lock.ts",
  "packages/web/src/connection/index.ts",
  "packages/web/src/reading/index.ts",
  "packages/web/src/frame/frame.module.css",
  "packages/web/src/frame/header.stories.tsx",
  "packages/web/src/frame/route.test-helper.tsx",
  "packages/web/src/sessions/index.ts",
  "packages/web/src/sessions/sessions-page.tsx",
];

// The first run loads the parser and prepares the rules. It happens here and not in a test, because a test has a time
// limit that a busy machine can exceed. It writes nothing: a file that is made here would stay behind when an error
// follows or when no test of this file is chosen, because Vitest then runs no hook.
await linterOf(import.meta.dirname).lintText('import { appRoutes } from "./routes";', {
  filePath: join(import.meta.dirname, "packages/web/src/page.ts"),
});

let project;
let linter;

beforeAll(() => {
  project = realpathSync(mkdtempSync(join(tmpdir(), "claude-lens-boundaries-")));
  for (const file of IMPORTED_FILES) {
    mkdirSync(dirname(join(project, file)), { recursive: true });
    writeFileSync(join(project, file), "export {};\n");
  }
  linter = linterOf(project);
});

afterAll(() => {
  rmSync(project, { recursive: true });
});

test.each([
  // Packages
  ["packages/web/src/page.ts", 'import { Session } from "@claude-lens/contract";'],
  ["packages/web/src/page.ts", 'import { appRoutes } from "./routes";'],
  ["packages/web/src/page.ts", 'import { useState } from "react";'],
  ["packages/cli/src/start.ts", 'import { startServer } from "@claude-lens/server";'],
  ["packages/server/src/sessions/session.ts", 'import { Session } from "@claude-lens/contract";'],
  // Topics
  ["packages/server/src/sessions/session-service.ts", 'import { callCost } from "../pricing";'],
  ["packages/server/src/ingestion/import-service.ts", 'import { announce } from "../live";'],
  ["packages/server/src/ingestion/import-service.ts", 'import { readRow } from "../transcripts";'],
  ["packages/server/src/claude-settings/settings-service.ts", 'import { findModel } from "../pricing";'],
  ["packages/server/src/http-server/application.ts", 'import { textOfError } from "../disclosure";'],
  ["packages/server/src/transcripts/row-name.ts", 'import { isShortName } from "../disclosure";'],
  ["packages/server/src/start-server.ts", 'import { SessionRepository } from "./sessions/session-repository";'],
  // Layers
  ["packages/server/src/sessions/session-controller.ts", 'import { SessionService } from "./session-service";'],
  ["packages/server/src/sessions/session-service.ts", 'import { SessionRepository } from "./session-repository";'],
  ["packages/server/src/sessions/session-repository.ts", 'import { openDatabase } from "../database";'],
  ["packages/server/src/sessions/session-repository.ts", 'import { DatabaseSync } from "node:sqlite";'],
  ["packages/server/src/sessions/index.ts", 'export { SessionService } from "./session-service";'],
  ["packages/server/src/ingestion/import-service.ts", 'import { SessionService } from "../sessions";'],
  // The HTTP library
  ["packages/server/src/sessions/session-controller.ts", 'import { Hono } from "hono";'],
  ["packages/server/src/sessions/session-controller.ts", 'import { streamSSE } from "hono/streaming";'],
  ["packages/server/src/sessions/session-controller.ts", 'import { createApplication } from "../http-server";'],
  ["packages/server/src/http-server/application.ts", 'import { bodyLimit } from "hono/body-limit";'],
  ["packages/server/src/http-server/node-http-server.ts", 'import { serve } from "@hono/node-server";'],
  // Tests
  ["packages/server/src/sessions/session.test.ts", 'import { SessionRepository } from "./session-repository";'],
  ["packages/server/src/pricing/catalog.test.ts", 'import { aSession } from "../sessions/session.test-helper";'],
  ["packages/server/src/database/open-database.integration.test.ts", 'import { openDatabase } from "./open-database";'],
  ["packages/server/src/sessions/session.integration.test.ts", 'import { openDatabase } from "../database";'],
  ["packages/server/src/sessions/session.integration.test.ts", 'import { DatabaseSync } from "node:sqlite";'],
  ["packages/server/src/start-server.integration.test.ts", 'import { openDatabase } from "./database";'],
  [
    "packages/server/src/live/event-hub.test.ts",
    'import { MadeUpClock } from "../transcripts/following/made-up-clock.test-helper";',
  ],
  [
    "packages/server/src/server-clock.test-helper.ts",
    'import { MadeUpClock } from "./transcripts/following/made-up-clock.test-helper";',
  ],
  [
    "packages/server/src/ingestion/ingestion-service.integration.test.ts",
    'import { everythingIsDone } from "../transcripts/following/made-up-clock.test-helper";',
  ],
  // The command line
  ["packages/cli/src/main.ts", 'import { runCommand } from "./commands";'],
  ["packages/cli/src/main.ts", 'import { ServerFinder } from "./running-server/server-finder";'],
  ["packages/cli/src/commands/stop.ts", 'import { USAGE } from "./usage";'],
  ["packages/cli/src/commands/stop.ts", 'import { ServerFinder } from "../running-server";'],
  ["packages/cli/src/commands/start.ts", 'import { runServer } from "@claude-lens/server";'],
  ["packages/cli/src/commands/start-detached.ts", 'import { BackgroundServer } from "../background";'],
  ["packages/cli/src/commands/open.ts", 'import { Browser } from "../browser";'],
  ["packages/cli/src/detached-server.ts", 'import { LogFile } from "./background/log-file";'],
  ["packages/cli/src/running-server/health.ts", 'import { ServerHealth } from "@claude-lens/contract";'],
  ["packages/cli/src/running-server/health.ts", 'import { request } from "node:http";'],
  ["packages/cli/src/commands/stop.test.ts", 'import { aServer } from "../running-server/other-server.test-helper";'],
  // The web app
  ["packages/web/src/main.tsx", 'import "./theme/theme.css";'],
  ["packages/web/.storybook/preview.ts", 'import "../src/theme/theme.css";'],
  ["packages/web/src/theme/theme-switch.tsx", 'import { ChoiceField } from "../look";'],
  ["packages/web/src/sessions/session-page.tsx", 'import { tableStyles } from "../look";'],
  ["packages/web/src/frame/header.tsx", 'import { ThemeSwitch } from "../theme";'],
  ["packages/web/src/frame/header.tsx", 'import styles from "./frame.module.css";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { Page } from "../frame";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { Session } from "@claude-lens/contract";'],
  ["packages/web/src/sessions/session-entry.tsx", 'import { Formats } from "../figures";'],
  ["packages/web/src/sessions/session-list.tsx", 'import { useSessionList } from "../api";'],
  ["packages/web/src/sessions/session-page.tsx", 'import { TotalsOverTime } from "../charts";'],
  ["packages/web/src/charts/totals-chart.tsx", 'import { Formats } from "../figures";'],
  ["packages/web/src/charts/totals-chart.tsx", 'import { LineChart } from "recharts";'],
  ["packages/web/src/charts/totals-chart.stories.tsx", 'import { LineChart } from "recharts";'],
  ["packages/web/src/api/answers/zod.ts", 'import { config } from "zod";'],
  ["packages/web/src/api/answers/zod.ts", 'export { z } from "zod";'],
  ["packages/web/src/api/answers/session-list-schema.ts", 'import { z } from "./zod";'],
  ["packages/web/src/main.tsx", 'import { HttpApi } from "./api/http-api";'],
  ["packages/web/src/main.tsx", 'import { BrowserLeaderLock } from "./live/browser/browser-leader-lock";'],
  ["packages/web/src/live/ask-at-news.ts", 'import { SESSION_LISTS } from "../api";'],
  ["packages/web/src/connection/connection-notice.tsx", 'import { useConnection } from "../live";'],
  ["packages/web/src/reading/reading-notices.tsx", 'import { useConnection } from "../live";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { ReadingNotices } from "../reading";'],
  ["packages/web/src/frame/footer.stories.tsx", 'import { expect } from "storybook/test";'],
  ["packages/web/src/app.stories.tsx", 'import { aRoute } from "./frame/route.test-helper";'],
  ["packages/web/src/frame/footer.stories.tsx", 'import type { Meta } from "@storybook/react-vite";'],
  ["packages/web/src/frame/footer.stories.tsx", 'import { Default } from "./header.stories";'],
  ["packages/web/src/frame/frame.test.tsx", 'import { Default } from "./header.stories";'],
  ["packages/web/src/frame/route.test-helper.tsx", 'import { within } from "storybook/test";'],
  ["packages/web/src/sessions/sessions-page.stories.tsx", 'import { aRoute } from "../frame/route.test-helper";'],
])("%s may hold: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual([]);
});

test.each([
  // Packages
  ["packages/web/src/page.ts", 'import { startServer } from "@claude-lens/server";'],
  ["packages/web/src/page.ts", 'import type { Session } from "../../server/src/sessions/session";'],
  ["packages/web/src/page.ts", 'import { startServer } from "../../server/src/start-server";'],
  ["packages/server/src/sessions/session.ts", 'import { Page } from "@claude-lens/web";'],
  ["packages/contract/src/session.ts", 'import { z } from "zod";'],
  // Topics
  ["packages/server/src/sessions/session-service.ts", 'import { CATALOG } from "../pricing/catalog";'],
  ["packages/server/src/pricing/catalog.ts", 'import { Session } from "../sessions";'],
  ["packages/server/src/sessions/session.ts", 'import { CallFact } from "../transcripts";'],
  ["packages/server/src/claude-settings/settings-service.ts", 'import { SessionService } from "../sessions";'],
  ["packages/server/src/live/announce-service.ts", 'import { importAll } from "../ingestion";'],
  ["packages/server/src/disclosure/closed-error.ts", 'import { HistoryRefusalError } from "../sessions";'],
  ["packages/server/src/unlisted/anything.ts", 'import { callCost } from "../pricing";'],
  ["packages/server/src/sessions/session.ts", 'import { startServer } from "../start-server";'],
  // Layers
  ["packages/server/src/sessions/session-controller.ts", 'import { SessionRepository } from "./session-repository";'],
  ["packages/server/src/sessions/session-service.ts", 'import { SessionController } from "./session-controller";'],
  ["packages/server/src/sessions/session-service.ts", 'import { openDatabase } from "../database";'],
  ["packages/server/src/sessions/session-service.ts", 'import { DatabaseSync } from "node:sqlite";'],
  ["packages/server/src/sessions/session-repository.ts", 'import { SessionService } from "./session-service";'],
  ["packages/server/src/sessions/session.ts", 'import { SessionRepository } from "./session-repository";'],
  ["packages/server/src/sessions/index.ts", 'export { SessionRepository } from "./session-repository";'],
  ["packages/server/src/ingestion/facts-repository.ts", 'import { SessionService } from "../sessions";'],
  // The HTTP library
  ["packages/server/src/sessions/session-service.ts", 'import { Hono } from "hono";'],
  ["packages/server/src/sessions/session.ts", 'import type { Context } from "hono";'],
  ["packages/server/src/sessions/session.ts", 'import { bodyLimit } from "hono/body-limit";'],
  ["packages/server/src/sessions/session.test.ts", 'import { Hono } from "hono";'],
  ["packages/server/src/sessions/session-controller.ts", 'import { serve } from "@hono/node-server";'],
  ["packages/server/src/start-server.ts", 'import { Hono } from "hono";'],
  ["packages/server/src/start-server.ts", 'import { serve } from "@hono/node-server";'],
  ["packages/cli/src/start.ts", 'import { Hono } from "hono";'],
  ["packages/web/src/page.ts", 'import { hc } from "hono/client";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { hc } from "hono/client";'],
  // Tests
  ["packages/server/src/sessions/session.ts", 'import { aSession } from "./session.test-helper";'],
  ["packages/server/src/sessions/session.test.ts", 'import { CATALOG } from "../pricing/catalog";'],
  ["packages/server/src/sessions/session.integration.test.ts", 'import { CATALOG } from "../pricing/catalog";'],
  ["packages/server/src/database/open-database.test.ts", 'import { openDatabase } from "./open-database";'],
  ["packages/server/src/sessions/session.test.ts", 'import { openDatabase } from "../database";'],
  ["packages/server/src/sessions/session.test.ts", 'import { DatabaseSync } from "node:sqlite";'],
  ["packages/server/src/sessions/session.test.ts", 'const sqlite = import("node:sqlite");'],
  ["packages/server/src/sessions/session.test.ts", 'const sqlite = require("node:sqlite");'],
  ["packages/server/src/start-server.test.ts", 'import { openDatabase } from "./database";'],
  ["packages/server/src/start-server.test.ts", 'import { DatabaseSync } from "node:sqlite";'],
  [
    "packages/server/src/live-server.integration.test.ts",
    'import { MadeUpClock } from "./transcripts/following/made-up-clock.test-helper";',
  ],
  [
    "packages/server/src/live-server.integration.test.ts",
    'import { MadeUpClock as Clock } from "./transcripts/following/made-up-clock.test-helper";',
  ],
  [
    "packages/server/src/transcripts/following/transcript-follower.integration.test.ts",
    'import { everythingIsDone, MadeUpClock } from "./made-up-clock.test-helper";',
  ],
  [
    "packages/server/src/ingestion/ingestion-service.integration.test.ts",
    'export { MadeUpClock } from "../transcripts/following/made-up-clock.test-helper";',
  ],
  ["packages/cli/src/start.test.ts", 'import { DatabaseSync } from "node:sqlite";'],
  // The command line
  ["packages/cli/src/commands/stop.ts", 'import { ServerFinder } from "../running-server/server-finder";'],
  ["packages/cli/src/running-server/server-finder.ts", 'import { runCommand } from "../commands";'],
  ["packages/cli/src/background/log-file.ts", 'import { runCommand } from "../commands";'],
  ["packages/cli/src/browser/system-browser.ts", 'import { runCommand } from "../commands";'],
  ["packages/cli/src/commands/start-detached.ts", 'import { LogFile } from "../background/log-file";'],
  ["packages/cli/src/commands/stop.ts", 'import { main } from "../main";'],
  ["packages/cli/src/commands/stop.ts", 'import { startServer } from "../../../server/src/start-server";'],
  ["packages/cli/src/commands/stop.ts", 'import { Page } from "@claude-lens/web";'],
  ["packages/cli/src/commands/stop.ts", 'import { Hono } from "hono";'],
  ["packages/cli/src/commands/stop.ts", 'import { aServer } from "../running-server/other-server.test-helper";'],
  ["packages/cli/src/unlisted/anything.ts", 'import { ServerFinder } from "../running-server";'],
  // The web app
  ["packages/web/src/sessions/sessions-page.tsx", 'import { startServer } from "@claude-lens/server";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { Session } from "../../../server/src/sessions";'],
  ["packages/server/src/sessions/session.ts", 'import { SessionsPage } from "../../../web/src/sessions";'],
  ["packages/web/.storybook/preview.ts", 'import { startServer } from "../../server/src/start-server";'],
  ["packages/web/src/main.tsx", 'import { join } from "node:path";'],
  ["packages/web/src/theme/theme-choice.ts", 'import { join } from "node:path";'],
  ["packages/web/src/frame/header.tsx", 'import { Theme } from "../theme/theme-choice";'],
  ["packages/web/src/theme/theme-choice.ts", 'import { Page } from "../frame";'],
  ["packages/web/src/theme/theme-switch.tsx", 'import { Button } from "../look/button";'],
  ["packages/web/src/look/button.tsx", 'import { Theme } from "../theme";'],
  ["packages/web/src/frame/header.tsx", 'import { SessionsPage } from "../sessions";'],
  ["packages/web/src/frame/header.tsx", 'import { Formats } from "../figures";'],
  ["packages/web/src/frame/header.tsx", 'import { Api } from "../api";'],
  ["packages/web/src/figures/formats.ts", 'import { Api } from "../api";'],
  ["packages/web/src/api/api.ts", 'import { SessionsPage } from "../sessions";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { HttpApi } from "../api/http-api";'],
  ["packages/web/src/frame/header.tsx", 'import { StopButton } from "../connection";'],
  ["packages/web/src/api/asking/request-gate.ts", 'import { LiveUpdates } from "../../live";'],
  ["packages/web/src/live/ask-at-news.ts", 'import { StopButton } from "../connection";'],
  ["packages/web/src/live/ask-at-news.ts", 'import { ReadingNotices } from "../reading";'],
  ["packages/web/src/reading/reading-notices.tsx", 'import { SessionsPage } from "../sessions";'],
  [
    "packages/web/src/connection/connection-notice.tsx",
    'import { BrowserLeaderLock } from "../live/browser/browser-leader-lock";',
  ],
  ["packages/web/src/api/answers/session-list-schema.ts", 'import { z } from "zod";'],
  ["packages/web/src/api/answers/session-list-schema.ts", 'import { z } from "zod/mini";'],
  ["packages/web/src/api/answers/session-list-schema.test.ts", 'import { z } from "zod";'],
  ["packages/web/src/sessions/zod.ts", 'import { z } from "zod";'],
  ["packages/web/src/main.tsx", 'import { z } from "zod";'],
  ["packages/web/src/sessions/session-page.tsx", 'import { LineChart } from "recharts";'],
  ["packages/web/src/sessions/session-page.tsx", 'import { getNiceTickValues } from "recharts/es6/util/scale";'],
  ["packages/web/src/sessions/session-page.stories.tsx", 'import { LineChart } from "recharts";'],
  ["packages/web/src/main.tsx", 'import { LineChart } from "recharts";'],
  ["packages/web/src/charts/totals-chart.tsx", 'import { useSessionSeries } from "../api";'],
  ["packages/web/src/charts/totals-chart.tsx", 'import { WORDING } from "../sessions";'],
  ["packages/web/src/unlisted/anything.tsx", 'import { Page } from "../frame";'],
  ["packages/web/src/sessions/sessions-page.tsx", 'import { appRoutes } from "../routes";'],
  ["packages/web/src/frame/header.tsx", 'import { fn } from "storybook/test";'],
  ["packages/web/src/frame/header.tsx", 'import { Meta } from "@storybook/react-vite";'],
  ["packages/web/src/frame/header.test.ts", 'import { expect } from "storybook/test";'],
  ["packages/web/src/frame/header.tsx", 'import { Default } from "./header.stories";'],
  ["packages/web/src/main.tsx", 'import { Default } from "./frame/header.stories";'],
  ["packages/web/src/main.tsx", 'import { aRoute } from "./frame/route.test-helper";'],
  ["packages/web/src/frame/header.tsx", 'import { aRoute } from "./route.test-helper";'],
])("%s may not hold: %s", async (file, code) => {
  const refusals = await refusalsOf(file, code);

  expect(refusals).toEqual(["boundaries/dependencies"]);
});

function linterOf(folder) {
  return new ESLint({
    cwd: folder,
    overrideConfigFile: true,
    overrideConfig: {
      files: ["**/*.{ts,tsx}"],
      languageOptions: { parser: typescript.parser },
      plugins: { boundaries },
      settings: { ...boundarySettings, "boundaries/root-path": folder },
      rules: boundaryRules,
    },
  });
}

async function refusalsOf(file, code) {
  const [result] = await linter.lintText(code, { filePath: join(project, file) });

  return result.messages.map((message) => message.ruleId);
}
