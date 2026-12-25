import { expect, Locator, Page } from "@playwright/test";

import { MadeUpSession, MODEL_WITH_A_PRICE, MODEL_WITHOUT_A_PRICE } from "./made-up-session.test-helper";
import { RunningCommand } from "./running-command.test-helper";
import { FlowArguments, test } from "./whole-flow.test-helper";

const NARROW_WIDTH = 320;
const WHY_DASHED = "Dashed: at least this much, because calls up to there have no sure price.";

test("what a transcript holds reaches the screen, also what is added later", async ({
  context,
  home,
  page,
}: FlowArguments): Promise<void> => {
  const rolls = new MadeUpSession(home.folder, 1, "Rolls");
  rolls.addCalls(MODEL_WITH_A_PRICE, MODEL_WITH_A_PRICE);
  const listed = (anyPage: Page): Locator => anyPage.getByRole("listitem").filter({ hasText: "Rolls" });
  const charts: Locator = page.getByRole("img", { name: /so far/ });
  const dashedLine: Locator = charts.first().locator("path.recharts-line-curve[d][stroke-dasharray]");

  const server: RunningCommand = await test.step("the server starts", (): Promise<RunningCommand> => home.start());

  await test.step("the list shows the session", async (): Promise<void> => {
    await page.goto(server.address);
    await expect(listed(page)).toContainText("$8.00");
  });

  await test.step("its link leads to its page", async (): Promise<void> => {
    await page.getByLabel("Theme").selectOption("dark");
    await listed(page).getByRole("link").click();
    await expect(page).toHaveURL(`${server.address}/sessions/${rolls.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rolls");
    await expect(page.getByText("Cost so far: $8.00")).toBeVisible();
    await expect(charts).toHaveCount(2);
    await expect(charts.first().locator("path.recharts-line-curve[d]")).toHaveCount(1);
  });

  const list: Page = await context.newPage();
  await test.step("a second page shows the list", async (): Promise<void> => {
    await list.goto(server.address);
    await expect(listed(list)).toContainText("$8.00");
  });

  await test.step("two more calls arrive on both pages", async (): Promise<void> => {
    rolls.addCalls(MODEL_WITH_A_PRICE, MODEL_WITHOUT_A_PRICE);
    await expect(page.getByText("Cost so far: at least $12.00")).toBeVisible();
    await expect(listed(list)).toContainText("at least $12.00");
    // Until the answers for the session and for its calls agree, the charts can give another reason for their dashes.
    await expect(page.getByText(WHY_DASHED, { exact: true })).toHaveCount(2);
    await expect(dashedLine).toHaveCount(1);
    await expect(page.getByText(/not understood|not fully/)).toHaveCount(0);
  });

  await test.step("the page draws itself anew in a narrow window", async (): Promise<void> => {
    await page.setViewportSize({ width: NARROW_WIDTH, height: 700 });
    await page.getByText("The same as a table").click();
    await expect(page.getByRole("columnheader", { name: "Until" })).toBeVisible();
    await expect.poll((): Promise<number> => widthOf(charts.first().locator("svg").first())).toBeLessThan(NARROW_WIDTH);
    await expect(dashedLine).toHaveCount(1);
  });

  await test.step("the page is the same after it is loaded anew", async (): Promise<void> => {
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByText("Cost so far: at least $12.00")).toBeVisible();
  });
});

async function widthOf(drawing: Locator): Promise<number> {
  return drawing.evaluate((element: Element): number => element.getBoundingClientRect().width);
}
