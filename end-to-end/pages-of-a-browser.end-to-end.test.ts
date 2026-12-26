import { CDPSession, expect, Locator, Page, Request } from "@playwright/test";

import { MadeUpSession, MODEL_WITH_A_PRICE } from "./made-up-session.test-helper";
import { OpenStreams } from "./open-streams.test-helper";
import { RunningCommand } from "./running-command.test-helper";
import { FlowArguments, test } from "./whole-flow.test-helper";

test("the pages of a browser share one stream and go on without their leader", async ({
  context,
  home,
}: FlowArguments): Promise<void> => {
  const rolls = new MadeUpSession(home.folder, 1, "Rolls");
  rolls.addCalls(MODEL_WITH_A_PRICE);
  const streams = new OpenStreams(context);
  const allBut = (left: Page): Page[] => context.pages().filter((page: Page): boolean => page !== left);

  const server: RunningCommand = await test.step("the server starts", (): Promise<RunningCommand> => home.start());

  await test.step("three pages show the list over one stream", async (): Promise<void> => {
    for (const page of [await context.newPage(), await context.newPage(), await context.newPage()]) {
      await page.goto(server.address);
      await expect(listed(page, "Rolls")).toContainText("$4.00");
    }
    await streams.leader();
  });

  await test.step("all of them hear that the session runs", async (): Promise<void> => {
    rolls.begin();
    await expectRunning(context.pages(), true);
  });

  await test.step("a page that nobody sees asks for nothing, and asks again once it is seen", async (): Promise<void> => {
    // The leader passes news on and decides about itself in the same turn, so it has asked, if it does, before another page
    // can show them. It does not look for a leader when it is seen, so nothing else than being seen has it ask then.
    const leader: Page = await streams.leader();
    const asked: string[] = await hide(leader);
    rolls.end();
    await expectRunning(allBut(leader), false);
    await expectNothingAsked(leader, asked);
    await tellWhetherItIsHidden(leader, false);
    await expectRunning([leader], false);
    rolls.begin();
    await expectRunning(context.pages(), true);
  });

  await test.step("a session that begins shows on all of them", async (): Promise<void> => {
    // Has no call and comes while nothing else happens, because any other news would have the pages ask for the list too.
    new MadeUpSession(home.folder, 2, "Bagels");
    for (const page of context.pages()) {
      await expect(listed(page, "Bagels")).toHaveCount(1);
    }
  });

  await test.step("another page leads while the leader hangs", async (): Promise<void> => {
    const hung: Page = await streams.leader();
    const others: Page[] = allBut(hung);
    const debuggerOfPage: CDPSession = await context.newCDPSession(hung);
    await debuggerOfPage.send("Debugger.enable");
    // Holds the page at its next line of code, so at the latest when another page asks it whether it still leads.
    await debuggerOfPage.send("Debugger.pause");
    await Promise.all(others.map((page: Page): Promise<void> => tellWhetherItIsHidden(page, false)));
    await expect.poll((): boolean => streams.pages().some((page: Page): boolean => page !== hung)).toBe(true);
    rolls.end();
    await expectRunning(others, false);
    await debuggerOfPage.detach();
    await expectRunning([hung], false);
  });

  await test.step("the others go on when the leader is closed", async (): Promise<void> => {
    const leader: Page = await streams.leader();
    await leader.close();
    rolls.begin();
    await expectRunning(context.pages(), true);
  });

  const lastLeader: Page = await streams.leader();

  await test.step("all of them hear of a stop in a page that does not lead", async (): Promise<void> => {
    const page: Page = allBut(lastLeader)[0] as Page;
    await page.getByRole("button", { name: "Stop claude-lens" }).click();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    for (const stopped of context.pages()) {
      await expect(stopped.getByRole("status").first()).toContainText("claude-lens has stopped");
    }
    expect(await server.ended).toBe(0);
  });

  await test.step("they go on after a new start, also with a session whose transcript is gone, and a hidden one once it is seen", async (): Promise<void> => {
    // It leads on without a server. When its new stream opens, it tells the others and decides about itself in the same turn,
    // and the others ask for nothing before that.
    const asked: string[] = await hide(lastLeader);
    rolls.removeTranscript();
    const bread = new MadeUpSession(home.folder, 3, "Bread");
    bread.addCalls(MODEL_WITH_A_PRICE);
    const newServer: RunningCommand = await home.start(Number(new URL(server.address).port));
    expect(newServer.address).toBe(server.address);
    await expectCosts(allBut(lastLeader), ["Bread", "Rolls"]);
    await expectNothingAsked(lastLeader, asked);
    await tellWhetherItIsHidden(lastLeader, false);
    await expectCosts([lastLeader], ["Bread", "Rolls"]);
    await streams.leader();
  });
});

function listed(page: Page, title: string): Locator {
  return page.getByRole("listitem").filter({ hasText: title });
}

async function expectRunning(pages: Page[], runs: boolean): Promise<void> {
  for (const page of pages) {
    await expect(page.getByText(/Running$/)).toHaveCount(runs ? 1 : 0);
  }
}

async function expectCosts(pages: Page[], titles: string[]): Promise<void> {
  for (const page of pages) {
    for (const title of titles) {
      await expect(listed(page, title)).toContainText("$4.00");
    }
  }
}

/** Has a page take itself for one that nobody sees. The list that it returns grows with each path that the page asks for. */
async function hide(page: Page): Promise<string[]> {
  const asked: string[] = [];
  await tellWhetherItIsHidden(page, true);
  page.on("request", (request: Request): void => {
    const { pathname }: URL = new URL(request.url());
    // A leader opens the stream of all pages, whether or not somebody sees it.
    if (pathname !== "/api/events") {
      asked.push(pathname);
    }
  });

  return asked;
}

async function expectNothingAsked(hidden: Page, asked: string[]): Promise<void> {
  // The page answers in order, so the test has heard of all that it asked for until now.
  expect(await hidden.evaluate((): boolean => document.hidden)).toBe(true);
  expect(asked, "what the page that nobody sees asked for").toEqual([]);
}

/** Has a page take itself for one that nobody sees, or that is seen again, and sends it the event of the browser for it. */
async function tellWhetherItIsHidden(page: Page, isHidden: boolean): Promise<void> {
  await page.evaluate((hidden: boolean): void => {
    Object.defineProperty(document, "hidden", { configurable: true, value: hidden });
    document.dispatchEvent(new Event("visibilitychange"));
  }, isHidden);
}
