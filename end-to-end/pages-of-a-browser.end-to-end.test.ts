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

  await test.step("a session that begins shows on all of them", async (): Promise<void> => {
    // Has no call and comes while nothing else happens, because any other news would have the pages ask for the list too.
    new MadeUpSession(home.folder, 2, "Bagels");
    for (const page of context.pages()) {
      await expect(listed(page, "Bagels")).toHaveCount(1);
    }
  });

  await test.step("a page that is seen again asks again", async (): Promise<void> => {
    // The leader does not look for a leader when it is seen, so nothing else than being seen has it ask.
    const page: Page = await streams.leader();
    const asked: Promise<Request> = page.waitForRequest((request: Request): boolean => asksForTheList(request));
    await tellThatItIsSeen(page);
    await asked;
  });

  await test.step("another page leads while the leader hangs", async (): Promise<void> => {
    const hung: Page = await streams.leader();
    const others: Page[] = allBut(hung);
    const debuggerOfPage: CDPSession = await context.newCDPSession(hung);
    await debuggerOfPage.send("Debugger.enable");
    // Holds the page at its next line of code, so at the latest when another page asks it whether it still leads.
    await debuggerOfPage.send("Debugger.pause");
    await Promise.all(others.map(tellThatItIsSeen));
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

  await test.step("all of them hear of a stop in a page that does not lead", async (): Promise<void> => {
    const page: Page = allBut(await streams.leader())[0] as Page;
    await page.getByRole("button", { name: "Stop claude-lens" }).click();
    await page.getByRole("button", { name: "Stop", exact: true }).click();
    for (const stopped of context.pages()) {
      await expect(stopped.getByRole("status").first()).toContainText("claude-lens has stopped");
    }
    expect(await server.ended).toBe(0);
  });

  await test.step("they go on after a new start, also with a session whose transcript is gone", async (): Promise<void> => {
    rolls.removeTranscript();
    const bread = new MadeUpSession(home.folder, 3, "Bread");
    bread.addCalls(MODEL_WITH_A_PRICE);
    const newServer: RunningCommand = await home.start(Number(new URL(server.address).port));
    expect(newServer.address).toBe(server.address);
    for (const page of context.pages()) {
      await expect(listed(page, "Bread")).toContainText("$4.00");
      await expect(listed(page, "Rolls")).toContainText("$4.00");
    }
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

/** Sends a page the event of the browser that says that a person can see it again. */
async function tellThatItIsSeen(page: Page): Promise<void> {
  await page.evaluate((): void => void document.dispatchEvent(new Event("visibilitychange")));
}

function asksForTheList(request: Request): boolean {
  return new URL(request.url()).pathname === "/api/sessions";
}
