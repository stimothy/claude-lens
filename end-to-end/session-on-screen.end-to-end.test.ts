import { expect, Locator, Page } from "@playwright/test";

import { MadeUpSession, MODEL_WITH_A_PRICE, MODEL_WITHOUT_A_PRICE } from "./made-up-session.test-helper";
import { RunningCommand } from "./running-command.test-helper";
import { FlowArguments, test } from "./whole-flow.test-helper";

const NARROW_WIDTH = 320;
const WIDE_WIDTH = 1200;
// What a window 1280 pixels wide and 600 high has left at a zoom of 400%, together with the narrow width.
const LOW_HEIGHT = 150;
const LOW_HEIGHT_FOR_LARGE_TEXT = 250;
// The browser places an element at a fraction of a pixel, which can lie outside the window.
const NEARLY_ALL = 0.95;
const WHY_DASHED = "Dashed: at least this much, because calls up to there have no sure price.";

/** How a line is drawn: solid where the total is sure, and dashed where it can have been higher. */
type Line = "solid" | "dashed";

/** A file of the icon of the tab, as the browser has loaded it. */
interface IconOfTab {
  server: string;
  path: string;
  sides: [number, number];
}

test("what a transcript holds reaches the screen, also what is added later", async ({
  context,
  home,
  page,
}: FlowArguments): Promise<void> => {
  const rolls = new MadeUpSession(home.folder, 1, "Rolls");
  rolls.addCalls(MODEL_WITH_A_PRICE, MODEL_WITH_A_PRICE);
  const bread = new MadeUpSession(home.folder, 2, "Bread");
  bread.addCallsWithWebSearches(MODEL_WITH_A_PRICE, MODEL_WITH_A_PRICE);
  const listed = (anyPage: Page): Locator => anyPage.getByRole("row").filter({ hasText: "Rolls" });

  const server: RunningCommand = await test.step("the server starts", (): Promise<RunningCommand> => home.start());

  await test.step("the list shows the session", async (): Promise<void> => {
    await page.goto(server.address);
    await expect(listed(page)).toContainText("$8.00");
  });

  await test.step("the page is written in the font that the app brings", async (): Promise<void> => {
    // The browser loads the file only for a text that is written in it.
    await expect.poll((): Promise<string[]> => page.evaluate(fontsOfPage)).toEqual(["IBM Plex Sans: loaded"]);
  });

  await test.step("the tab has the icon that the app brings, in both of its files", async (): Promise<void> => {
    // The browser of the tests shows no tab and so asks for no icon. An image is held to the same rule of the policy.
    expect(await page.evaluate(iconsOfTab)).toEqual([
      { server: server.address, path: expect.stringMatching(/^\/assets\/tab-icon-[\w-]+\.png$/), sides: [32, 32] },
      { server: server.address, path: expect.stringMatching(/^\/assets\/tab-icon-[\w-]+\.svg$/), sides: [32, 32] },
    ]);
  });

  await test.step("its link leads to its page", async (): Promise<void> => {
    await page.getByRole("button", { name: "Theme and colors" }).click();
    await page.getByRole("combobox", { name: "Theme" }).selectOption("dark");
    await page.keyboard.press("Escape");
    await expect(page.getByRole("combobox", { name: "Theme" })).toBeHidden();
    await listed(page).getByRole("link").click();
    await expect(page).toHaveURL(`${server.address}/sessions/${rolls.id}`);
    await expect(page.getByRole("heading", { level: 1 })).toHaveText("Rolls");
    await expect(page.getByText("Cost so far: $8.00")).toBeVisible();
  });

  await test.step("every choice of the theme can be reached in a low window, also with a large text", async (): Promise<void> => {
    await page.setViewportSize({ width: NARROW_WIDTH, height: LOW_HEIGHT });
    await expectEveryChoiceInView(page);
    // The menu leaves its button free, so that a press there closes it again.
    await page.getByRole("button", { name: "Theme and colors" }).click();
    await expect(page.getByRole("combobox", { name: "Theme" })).toBeHidden();
    // The bar then has two lines and leaves the menu next to no room below it.
    await page.setViewportSize({ width: NARROW_WIDTH, height: LOW_HEIGHT_FOR_LARGE_TEXT });
    await page.evaluate((): void => void (document.documentElement.style.fontSize = "32px"));
    await expectEveryChoiceInView(page);
    await page.keyboard.press("Escape");
    await page.evaluate((): void => void (document.documentElement.style.fontSize = ""));
  });

  await test.step("so can they in a browser that cannot place the menu by its button", async (): Promise<void> => {
    const older: Page = await context.newPage();
    await older.setViewportSize({ width: NARROW_WIDTH, height: LOW_HEIGHT });
    await older.goto(server.address);
    expect(await older.evaluate(applyRulesForOlderBrowser)).toBe(1);
    for (const size of ["16px", "24px", "32px"]) {
      await older.evaluate((text: string): void => void (document.documentElement.style.fontSize = text), size);
      await expectEveryChoiceInView(older);
      await expect(older.locator("[popover]"), `the menu at a text of ${size}`).toBeInViewport({ ratio: 1 });
      await older.keyboard.press("Escape");
    }
    await older.close();
  });

  await test.step("its solid lines are drawn in a wide and in a narrow window", async (): Promise<void> => {
    await expectChartsInBothWindows(page, [["solid"], ["solid"]]);
  });

  await test.step("the header and the footer stay in view in the middle of the long page", async (): Promise<void> => {
    await page.evaluate((): void => window.scrollTo(0, document.documentElement.scrollHeight / 2));
    await expect.poll((): Promise<number> => page.evaluate((): number => window.scrollY)).toBeGreaterThan(0);
    for (const bar of [page.getByRole("banner"), page.getByRole("contentinfo")]) {
      await expect(bar).toBeInViewport({ ratio: NEARLY_ALL });
    }
  });

  const list: Page = await context.newPage();
  await test.step("a second page shows the list", async (): Promise<void> => {
    await list.goto(server.address);
    await expect(listed(list)).toContainText("$8.00");
  });

  await test.step("two more calls arrive on both pages", async (): Promise<void> => {
    rolls.addCalls(MODEL_WITH_A_PRICE, MODEL_WITHOUT_A_PRICE);
    await expect(page.getByText("Cost so far: at least $12.00")).toBeVisible();
    await expect(listed(list)).toContainText("≥ $12.00");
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

  await test.step("the page of what the figures mean has an address of its own, also after it is loaded anew", async (): Promise<void> => {
    const meaning: Locator = list.getByRole("heading", { level: 1, name: "What BITE and Cost mean" });
    await list.goto(`${server.address}/figures`);
    await expect(meaning).toBeVisible();
    await list.reload();
    await expect(meaning).toBeVisible();
  });
});

test.describe("in a browser with another language and another time zone", (): void => {
  test.use({ locale: "de-DE", timezoneId: "Asia/Tokyo" });

  test("the list writes the times and the figures as that browser does", async ({
    home,
    page,
  }: FlowArguments): Promise<void> => {
    const rolls = new MadeUpSession(home.folder, 1, "Rolls");
    rolls.addCalls(MODEL_WITH_A_PRICE);
    const server: RunningCommand = await home.start();

    await page.goto(server.address);

    const row: Locator = page.getByRole("row").filter({ hasText: "Rolls" });
    // The rows of the transcript are from the minutes after 10:00 in UTC.
    await expect(row).toContainText("15.01.2026, 19:01");
    await expect(row).toContainText("1.000.000");
  });
});

/** Opens the menu of the theme, goes through it with the Tab key and expects to see each choice. */
async function expectEveryChoiceInView(page: Page): Promise<void> {
  // With the largest text in the lowest window, the footer lies over the button, where only the keyboard reaches it.
  await page.getByRole("button", { name: "Theme and colors" }).press("Enter");
  for (const name of ["Theme", "Color vision"]) {
    const choice: Locator = page.getByRole("combobox", { name });
    await page.keyboard.press("Tab");
    await expect(choice).toBeFocused();
    await expect(choice).toBeInViewport({ ratio: NEARLY_ALL });
  }
}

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

/**
 * Runs in the page. Has the browser apply what the style sheets hold for a browser that does not know position-area, and
 * nothing of what such a browser would drop. It tells how many rules these are.
 */
function applyRulesForOlderBrowser(): number {
  let applied: number = 0;
  for (const sheet of document.styleSheets) {
    const rules: CSSRule[] = [...sheet.cssRules]
      .filter((rule: CSSRule): rule is CSSSupportsRule => rule instanceof CSSSupportsRule)
      .filter(({ conditionText }: CSSSupportsRule): boolean => /^not \(position-area/.test(conditionText))
      .flatMap(({ cssRules }: CSSSupportsRule): CSSRule[] => [...cssRules]);
    for (const { cssText } of rules) {
      const selector: string = cssText.slice(0, cssText.indexOf("{"));
      sheet.insertRule(`${selector} { position-area: none; position-try-fallbacks: none; }`, sheet.cssRules.length);
      sheet.insertRule(cssText, sheet.cssRules.length);
      applied += 1;
    }
  }

  return applied;
}

/** Runs in the page. Loads each icon that the page names for its tab, and tells where it comes from and how large it is. */
async function iconsOfTab(): Promise<IconOfTab[]> {
  const icons: HTMLLinkElement[] = [...document.querySelectorAll<HTMLLinkElement>("link[rel=icon]")];

  return Promise.all(
    icons.map(async ({ href }: HTMLLinkElement): Promise<IconOfTab> => {
      const { origin, pathname }: URL = new URL(href);
      const image = new Image();
      image.src = href;
      await image.decode();

      return { server: origin, path: pathname, sides: [image.naturalWidth, image.naturalHeight] };
    }),
  );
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
