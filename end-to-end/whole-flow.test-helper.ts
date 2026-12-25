import {
  Browser,
  BrowserContext,
  expect,
  LaunchOptions,
  Page,
  PlaywrightTestArgs,
  PlaywrightTestOptions,
  PlaywrightWorkerArgs,
  PlaywrightWorkerOptions,
  test as base,
  TestInfo,
  TestType,
} from "@playwright/test";
import { join } from "node:path";

import { RunningCommand } from "./running-command.test-helper";
import { SilentProxy } from "./silent-proxy.test-helper";
import { TemporaryHome } from "./temporary-home.test-helper";
import { WatchedPages } from "./watched-pages.test-helper";

const COMMAND: string = join(__dirname, "../packages/cli/bin/claude-lens.mjs");
// A name that no computer has.
const ELSEWHERE = "http://outside.invalid/";
// One for the process of the tests, because one browser serves them all.
const proxy = new SilentProxy();

/**
 * Declares a test of the whole flow. Every server that it starts is ended after it, however it ends. The test fails when a
 * page breaks its content security policy or meets an error that nothing catches, when a server writes more than its address,
 * and when anything asks another address than that of the server.
 */
export const test: TestType<FlowArguments, PlaywrightWorkerArgs & PlaywrightWorkerOptions> = base.extend<WholeFlow>({
  commandFile: [COMMAND, { option: true }],
  launchOptions: [
    async ({ launchOptions }: { launchOptions: LaunchOptions }, use: Use<LaunchOptions>): Promise<void> => {
      // Chromium leaves out the computer itself by default, under each of its names. Here only 127.0.0.1 is left out.
      const settings: LaunchOptions["proxy"] = { server: await proxy.address(), bypass: "<-loopback>,127.0.0.1" };
      await use({ ...launchOptions, proxy: settings });
    },
    { scope: "worker" },
  ],
  home: async (
    { commandFile }: Pick<WholeFlow, "commandFile">,
    use: Use<TemporaryHome>,
    testInfo: TestInfo,
  ): Promise<void> => {
    const home = new TemporaryHome(commandFile, await proxy.address());
    try {
      await use(home);
    } finally {
      if (testInfo.status !== "passed") {
        console.log(describeCommands(home));
      }
      await home.remove();
    }
    if (testInfo.status === "passed") {
      // Only now can no server say or ask anything any more. Asking one for its address also finds more than that.
      home.commands.forEach(({ address }: RunningCommand): string => address);
      expect(proxy.takeRequests(), "requests to elsewhere at the end of the servers").toEqual([]);
    }
  },
  context: async (
    { context, browser, home }: FlowArguments & PlaywrightWorkerArgs,
    use: Use<BrowserContext>,
    testInfo: TestInfo,
  ): Promise<void> => {
    const pages: WatchedPages = await WatchedPages.of(context);
    await use(context);
    let isFaultless = false;
    try {
      if (testInfo.status === "passed") {
        await expectNothingElsewhere(browser);
        await pages.expectNoFault(home.commands.map(({ address }: RunningCommand): string => address));
        isFaultless = true;
      }
    } finally {
      if (!isFaultless) {
        console.log(`${await pages.describe()}\n\nRequests to elsewhere: ${JSON.stringify(proxy.takeRequests())}`);
      }
    }
  },
});

/** What a test of the whole flow gets besides what Playwright gives it. */
export interface WholeFlow {
  /** The file of the command that is started. */
  commandFile: string;
  /** The home folder of the test, in which it starts the server. */
  home: TemporaryHome;
}

/** All that a test of the whole flow can ask for. */
export type FlowArguments = PlaywrightTestArgs & PlaywrightTestOptions & WholeFlow;

/** Hands a fixture to the test and waits until the test has ended. */
type Use<Fixture> = (fixture: Fixture) => Promise<void>;

/**
 * Expects that the proxy has heard nothing of the browser and the servers. Then it opens a page from elsewhere, to see that
 * the proxy would have heard it.
 */
async function expectNothingElsewhere(browser: Browser): Promise<void> {
  expect(proxy.takeRequests(), "requests to elsewhere").toEqual([]);
  const page: Page = await browser.newPage();
  await expect(page.goto(ELSEWHERE)).rejects.toThrow();
  await page.close();
  expect(proxy.takeRequests(), "requests to elsewhere, with the one that the test asked for").toEqual([
    `GET ${ELSEWHERE} HTTP/1.1`,
  ]);
}

function describeCommands(home: TemporaryHome): string {
  return home.commands
    .map(({ output }: RunningCommand, index: number): string => `Server ${index + 1} wrote:\n${output}`)
    .join("\n");
}
