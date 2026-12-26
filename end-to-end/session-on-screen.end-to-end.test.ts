import { expect, Locator, Page } from "@playwright/test";

import { MadeUpSession, MODEL_WITH_A_PRICE, MODEL_WITHOUT_A_PRICE } from "./made-up-session.test-helper";
import { RunningCommand } from "./running-command.test-helper";
import { FlowArguments, test } from "./whole-flow.test-helper";

const NARROW_WIDTH = 320;
const WIDE_WIDTH = 1200;
const WHY_DASHED = "Dashed: at least this much, because calls up to there have no sure price.";

/** How a line is drawn: solid where the total is sure, and dashed where it can have been higher. */
type Line = "solid" | "dashed";

test("what a transcript holds reaches the screen, also what is added later", async ({
  context,
  home,
  page,
}: FlowArguments): Promise<void> => {
  const rolls = new MadeUpSession(home.folder, 1, "Rolls");
  rolls.addCalls(MODEL_WITH_A_PRICE, MODEL_WITH_A_PRICE);
  const bread = new MadeUpSession(home.folder, 2, "Bread");
  bread.addCallsWithWebSearches(MODEL_WITH_A_PRICE, MODEL_WITH_A_PRICE);
  const listed = (anyPage: Page): Locator => anyPage.getByRole("listitem").filter({ hasText: "Rolls" });

  const server: RunningCommand = await test.step("the server starts", (): Promise<RunningCommand> => home.start());

  await test.step("the list shows the session", async (): Promise<void> => {
    await page.goto(server.address);
    await expect(listed(page)).toContainText("$8.00");
  });

  await test.step("the page is written in the font that the app brings", async (): Promise<void> => {
    // The browser loads the file only for a text that is written in it.
    await expect.poll((): Promise<string[]> => page.evaluate(fontsOfPage)).toEqual(["IBM Plex Sans: loaded"]);
  });

  await test.step("its link leads to its page", async (): Promise<void> => {
    await page.getByLabel("Theme").selectOption("dark");
    await listed(page).getByRole("link").click();
    await expect(page).toHaveURL(`${server.address}/sessions/${rolls.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rolls");
    await expect(page.getByText("Cost so far: $8.00")).toBeVisible();
  });

  await test.step("its solid lines are drawn in a wide and in a narrow window", async (): Promise<void> => {
    await expectChartsInBothWindows(page, [["solid"], ["solid"]]);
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
    await expect(page.getByText(/not understood|not fully/)).toHaveCount(0);
  });

  await test.step("its lines go on dashed in a wide and in a narrow window", async (): Promise<void> => {
    await expectChartsInBothWindows(page, [
      ["solid", "dashed"],
      ["solid", "dashed"],
    ]);
    await page.getByText("The same as a table").click();
    await expect(page.getByRole("columnheader", { name: "Until" })).toBeVisible();
  });

  await test.step("the page is the same after it is loaded anew", async (): Promise<void> => {
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
    await expect(page.getByText("Cost so far: at least $12.00")).toBeVisible();
  });

  await test.step("the cost of a session with web searches is dashed from its start", async (): Promise<void> => {
    await list.getByRole("link", { name: "Bread" }).click();
    await expect(list.getByText("Cost so far: at least $8.00")).toBeVisible();
    await expectChartsInBothWindows(list, [["solid"], ["dashed"]]);
  });
});

/**
 * Expects that a page draws the BITE and the cost of its session with these lines, first in a wide window and then in a
 * narrow one, which it leaves so. A chart library that writes a style into the page in one of these states breaks its policy.
 */
async function expectChartsInBothWindows(page: Page, lines: Line[][]): Promise<void> {
  const charts: Locator = page.getByRole("img", { name: /so far/ });
  for (const [width, narrowest] of [
    [WIDE_WIDTH, NARROW_WIDTH],
    [NARROW_WIDTH, 0],
  ] as const) {
    await page.setViewportSize({ width, height: 700 });
    await expect
      .poll((): Promise<boolean[]> => charts.evaluateAll(areBetween, { narrowest, widest: width }), "charts that fit")
      .toEqual([true, true]);
    await expect.poll((): Promise<Line[][]> => charts.evaluateAll(linesOf), "the lines of the charts").toEqual(lines);
  }
}

/** Runs in the page. Tells the fonts that its styles bring, and what has become of the file of each. */
function fontsOfPage(): string[] {
  return [...document.fonts].map(({ family, status }: FontFace): string => `${family}: ${status}`);
}

/** Runs in the page. Tells of each chart whether its drawing is wider than the one width and narrower than the other. */
function areBetween(charts: Element[], { narrowest, widest }: { narrowest: number; widest: number }): boolean[] {
  return charts.map((chart: Element): boolean => {
    const width: number = chart.querySelector("svg")?.getBoundingClientRect().width ?? 0;

    return width > narrowest && width < widest;
  });
}

/** Runs in the page. Tells the lines that are drawn in each chart. */
function linesOf(charts: Element[]): Line[][] {
  return charts.map((chart: Element): Line[] =>
    [...chart.querySelectorAll("path.recharts-line-curve[d]")].map((line: Element): Line =>
      line.hasAttribute("stroke-dasharray") ? "dashed" : "solid",
    ),
  );
}
