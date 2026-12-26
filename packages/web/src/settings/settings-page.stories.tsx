import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { createMemoryRouter, DataRouter } from "react-router";
import { RouterProvider } from "react-router/dom";
import { expect, userEvent, waitFor, within } from "storybook/test";

import {
  EVERYTHING,
  HistoryUnavailableError,
  NoAnswerError,
  ServerAnswers,
  ServerFailureError,
  UnexpectedAnswerError,
} from "../api";
import { ApiInMemory } from "../api/api-in-memory.test-helper";
import { heldAnswers } from "../api/server-answers.test-helper";
import { aModel, someSettings } from "../api/settings-overview.test-helper";
import { Formats } from "../figures";
import { LiveUpdatesInMemory } from "../live/live-updates-in-memory.test-helper";
import { pressOnRealKeyboard } from "../look/real-input.test-helper";
import { ThemeChoice } from "../theme";
import { contrastOf } from "../theme/contrast.test-helper";
import { enlargeText } from "../theme/large-text.test-helper";
import { ThemeChoicesInMemory } from "../theme/theme-choices.test-helper";
import { inEverySet, shownColors } from "../theme/theme-colors.test-helper";
import { SettingsPage, SettingsPageProps } from "./settings-page";
import { AutoCompactOverview, ModelAutoCompact, SettingsOverview } from "@claude-lens/contract";

const MANY_MODELS = 25;
const READABLE_AS_TEXT = 4.5;
const LARGEST_WINDOW = 1_000_000;
const LINES_OF_A_CHART = 5;

/** Every source that a window can have. While the first answer is awaited, the page says so, and the look can be chosen. */
export const EverySource: StoryObj<typeof SettingsPage> = { play: expectEverySource };

/**
 * More models than there are now, each with everything that a row can hold, and every sentence that the settings lead to while
 * auto-compact is on. The longest one is among them.
 */
export const ManyModels: StoryObj<typeof SettingsPage> = { play: showManyModels };

/** The same for a user with a large text. Whether everything fits is left to the check that follows every story. */
export const ManyModelsInLargeText: StoryObj<typeof SettingsPage> = {
  beforeEach: enlargeText("24px"),
  play: showManyModels,
};

/** No settings file, which is how Claude Code begins. It is said without a warning, and the defaults apply. */
export const NoSettingsFile: StoryObj<typeof SettingsPage> = { play: expectDefaultsWithoutFile };

/** A file of which Claude Code uses nothing. The page warns, and the defaults apply. */
export const FileWithoutEffect: StoryObj<typeof SettingsPage> = { play: expectDefaultsBesideWarning };

/** A file that says nothing certain. The page warns, and says of no model that a window applies. */
export const FileInDoubt: StoryObj<typeof SettingsPage> = { play: expectNothingKnown };

/** Sizes of the history that could not be read are told as not known, and never as nothing. */
export const SizesNotKnown: StoryObj<typeof SettingsPage> = { play: expectSizesNotKnown };

/** The look by the keyboard alone. The arrow keys choose, and each choice shows at once and is kept. */
export const LookByKeyboard: StoryObj<typeof SettingsPage> = { play: chooseByKeyboard };

/** The page in all eight sets of colors. The sample shows the colors of the set, and every word of it can be read. */
export const EverySetOfColors: StoryObj<typeof SettingsPage> = { play: expectSampleInEverySet };

/**
 * A server that fails, first before any answer and then after one, which stays and is told to be older. The page asks again
 * when the user wants it, through the gate.
 */
export const ServerFailure: StoryObj<typeof SettingsPage> = { play: tryAgainAfterFailure };

/** A server that is gone, and then a page that no change reaches. The look can still be chosen. */
export const NoAnswer: StoryObj<typeof SettingsPage> = { play: expectLookWithoutServer };

/** An answer that this page does not know, of which nothing is shown. A link loads the page anew. */
export const UnexpectedAnswer: StoryObj<typeof SettingsPage> = { play: expectNothingOfUnknownAnswer };

/** A history that cannot be read. */
export const HistoryUnavailable: StoryObj<typeof SettingsPage> = { play: expectHistoryUnavailable };

export default { component: SettingsPage } satisfies Meta<typeof SettingsPage>;

type Context = StoryContext<SettingsPageProps>;

async function expectEverySource({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerTo(api)} />);
  await expect(canvas.getByRole("status")).toHaveTextContent("Loading the settings...");
  await expect(document.head).toContainHTML("<title>Settings - claude-lens</title>");
  await expect(canvas.queryByRole("region", { name: "History" })).toBeNull();
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(canvas.getByRole("radio", { name: "Dark" })).toBeVisible();

  api.settingsRequests.answer(
    settingsWith({
      models: [
        aModel({ name: "By default" }),
        aModel({ id: "b", name: "With a suffix", hasSuffix: true, windowInTokens: 250_000, source: "modelSetting" }),
        aModel({ id: "c", name: "For all", windowInTokens: 300_000, source: "setting" }),
        aModel({ id: "d", name: "By a variable", windowInTokens: 200_000, source: "variable" }),
        aModel({ id: "e", name: "Turned off", windowInTokens: null, source: "off" }),
        aModel({ id: "f", name: "Without a default", windowInTokens: null, source: "notKnown", defaultWindow: null }),
        aModel({
          id: "g",
          name: "Set without a default",
          windowInTokens: 300_000,
          source: "setting",
          defaultWindow: null,
        }),
        aModel({ id: "h", name: "By default with a percentage", windowInTokens: 1_000_000 }),
      ],
    }),
  );

  await expect(await canvas.findByRole("table")).toBeVisible();
  await expect(canvas.getByRole("status")).toBeEmptyDOMElement();
  await expect(rowsOf(canvas)).toEqual([
    "Model | Context window | Auto-compact window | Set by",
    "By default | 1,000,000 | 400,000 | Default of Claude Code",
    "With a suffix with [1m] | 1,000,000 | 250,000 | Your setting for this model Default without settings: 400,000",
    "For all | 1,000,000 | 300,000 | Your setting for all models Default without settings: 400,000",
    "By a variable | 1,000,000 | 200,000 | Variable in your settings Default without settings: 400,000",
    "Turned off | 1,000,000 | Off | Turned off by your settings Default without settings: 400,000",
    "Without a default | 1,000,000 | Not known | Not known",
    "Set without a default | 1,000,000 | 300,000 | Your setting for all models Default without settings: not known",
    "By default with a percentage | 1,000,000 | 1,000,000 | Default of Claude Code",
  ]);
  const windows: HTMLElement = canvas.getByRole("region", { name: "Context and auto-compact" });
  await expect(windows).toHaveTextContent("By your settings of Claude Code");
  await expect(windows).toHaveTextContent("looks only at settings.json in .claude in your home folder");
  await expect(windows).toHaveTextContent(/a project or an administrator, a flag, a variable of the terminal/);
  await expect(windows).toHaveTextContent("Claude Code compacts a little before a window is full.");
  await expect(windows).toHaveTextContent("The defaults were read in the documentation of Claude Code on Dec 20, 2026");
  await expect(windows).toHaveTextContent("does not name Without a default and Set without a default");
  await expect(warningsOf(canvas)).toEqual([]);
  await expect(textOf(canvas.getByRole("region", { name: "History" }))).toBe(
    "History Only shown Database 48.2 MB Its log 4.12 MB Where .claude-lens in your home folder",
  );
}

async function showManyModels({ canvas, mount }: Context): Promise<void> {
  const models: ModelAutoCompact[] = Array.from(
    { length: MANY_MODELS },
    (_: unknown, index: number): ModelAutoCompact =>
      aModel({
        id: `made-up-${index}`,
        name: `Example with a long name ${index}`,
        hasSuffix: true,
        windowInTokens: LARGEST_WINDOW - index,
        source: "setting",
        defaultWindow: index === 0 ? null : aModel().defaultWindow,
      }),
  );
  await showSettings(
    mount,
    settingsWith({
      models,
      valuesNotUnderstood: 2,
      unknownModels: 3,
      isExtendedContextOff: true,
      percentageOfWindow: 80,
      assumedContextWindowInTokens: 300_000,
    }),
  );

  await expect(await canvas.findAllByRole("rowheader")).toHaveLength(MANY_MODELS);
  await expect(canvas.getByText(/^CLAUDE_AUTOCOMPACT_PCT_OVERRIDE is 80%/)).toBeVisible();
  await expect(canvas.queryByText(/a little before a window is full/)).toBeNull();
  await expect(canvas.getByText(/^The defaults were read in the documentation/)).toBeVisible();
  // A number that is cut in two would look like two numbers.
  for (const cell of canvas.getAllByText(/^[\d,]+$/)) {
    await expect(linesOf(cell), cell.outerHTML).toBe(1);
  }
}

async function expectDefaultsWithoutFile({ canvas, mount }: Context): Promise<void> {
  await showSettings(mount, settingsWith({ file: "missing" }));

  await expect(await canvas.findByText(/^There is no settings file in \.claude in your home folder/)).toBeVisible();
  await expect(warningsOf(canvas)).toEqual([]);
  await expect(rowsOf(canvas).slice(1)).toEqual(["Example 1 | 1,000,000 | 400,000 | Default of Claude Code"]);
}

async function expectDefaultsBesideWarning({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  await mount(<RouterProvider router={routerTo(api, server)} />);

  for (const [file, words] of [
    ["notJson", "Your settings file is not valid JSON"],
    ["otherShape", "Your settings file holds something other than settings"],
  ] as const) {
    server.gate.askAgain(EVERYTHING);
    api.settingsRequests.answer(settingsWith({ file }));
    await waitFor((): Promise<void> => expect(warningsOf(canvas)).toEqual([expect.stringContaining(words)]));
    await expect([getComputedStyle(canvas.getByText(new RegExp(`^${words}`))).color]).toEqual(shownColors(["warning"]));
    await expect(rowsOf(canvas).slice(1)).toEqual(["Example 1 | 1,000,000 | 400,000 | Default of Claude Code"]);
  }
}

async function expectNothingKnown({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  const models: ModelAutoCompact[] = [aModel({ windowInTokens: null, source: "notKnown" })];
  await mount(<RouterProvider router={routerTo(api, server)} />);

  for (const [overview, words] of [
    [{ file: "unreadable", models }, "Your settings file could not be read"],
    [{ file: "doubtful", models }, "Your settings file begins with a byte order mark"],
    [{ file: "doubtful", models, valuesNotUnderstood: 1 }, "1 value for auto-compact in your settings file is not"],
  ] satisfies [Partial<AutoCompactOverview>, string][]) {
    server.gate.askAgain(EVERYTHING);
    api.settingsRequests.answer(settingsWith(overview));
    await waitFor((): Promise<void> => expect(warningsOf(canvas)).toEqual([expect.stringContaining(words)]));
    await expect(rowsOf(canvas).slice(1)).toEqual([
      "Example 1 | 1,000,000 | Not known | Not known Default without settings: 400,000",
    ]);
  }
}

async function expectSizesNotKnown({ canvas, mount }: Context): Promise<void> {
  await showSettings(mount, someSettings({ history: { databaseInBytes: null, logInBytes: null } }));

  await expect(textOf(await canvas.findByRole("region", { name: "History" }))).toContain(
    "Database Not known Its log Not known",
  );
}

async function chooseByKeyboard({ canvas, mount }: Context): Promise<void> {
  const themeChoices = new ThemeChoicesInMemory();
  await showSettings(mount, someSettings(), themeChoices);
  const theme: HTMLElement = canvas.getByRole("group", { name: "Theme" });
  const colorVision: HTMLElement = canvas.getByRole("group", { name: "Color vision" });
  await expect(within(theme).getByRole("radio", { name: "Same as the system" })).toBeChecked();
  await expect(within(colorVision).getByRole("radio", { name: "Default" })).toBeChecked();

  await userEvent.tab();
  await expect(within(theme).getByRole("radio", { name: "Same as the system" })).toHaveFocus();
  // One press of the Tab key leaves the group, and the next group is one stop too. The theme is still that of the system, so
  // nothing but the color vision tells the page of this choice.
  await pressOnRealKeyboard("{Tab}{ArrowUp}");
  const tritan: HTMLElement = within(colorVision).getByRole("radio", { name: "Tritan (weak blue)" });
  await expect(tritan).toHaveFocus();
  await expect(tritan).toBeChecked();
  await expect(document.documentElement).toHaveAttribute("data-color-vision", "tritan");
  await expect(themeChoices.load()).toEqual({ theme: "system", colorVision: "tritan" });

  await pressOnRealKeyboard("{Shift>}{Tab}{/Shift}{ArrowRight}{ArrowRight}");
  const dark: HTMLElement = within(theme).getByRole("radio", { name: "Dark" });
  await expect(dark).toHaveFocus();
  await expect(dark).toBeChecked();
  await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await expect(themeChoices.load()).toEqual({ theme: "dark", colorVision: "tritan" });
  const [focus, action]: string[] = shownColors(["focus", "action"]);
  await expect(getComputedStyle(optionOf(dark))).toMatchObject({
    outlineStyle: "solid",
    outlineWidth: "3px",
    outlineColor: focus,
  });
  // What is chosen has a frame of its own beside the mark of the browser.
  await expect(framedIn(action, canvas)).toEqual(["Dark", "Tritan (weak blue)"]);
}

async function expectSampleInEverySet({ canvas, mount }: Context): Promise<void> {
  await showSettings(mount, someSettings());
  const look: HTMLElement = canvas.getByRole("region", { name: "Look" });
  const lines: Element[] = [...look.querySelectorAll("i")];
  await expect(lines).toHaveLength(LINES_OF_A_CHART);

  await inEverySet(async ({ theme, colorVision }: ThemeChoice): Promise<void> => {
    const set: string = `${theme}, ${colorVision}`;
    const ground: string = getComputedStyle(look).backgroundColor;
    const words: string[] = ["Running", "Warning", "Error", "Link"].map(
      (word: string): string => getComputedStyle(within(look).getByText(word)).color,
    );
    await expect(words, set).toEqual(shownColors(["success", "warning", "error", "action"]));
    await expect(
      lines.map((line: Element): string => getComputedStyle(line).backgroundColor),
      set,
    ).toEqual(shownColors(["series-1", "series-2", "series-3", "series-4", "series-5"]));
    for (const color of words) {
      await expect(contrastOf(color, ground), set).toBeGreaterThanOrEqual(READABLE_AS_TEXT);
    }
    // The part follows the page and not only its own choices.
    await waitFor((): Promise<void> =>
      expect(within(look).getAllByRole("radio", { checked: true }).map(valueOfOption), set).toEqual([
        { light: "Light", dark: "Dark", system: "" }[theme],
        {
          default: "Default",
          protan: "Protan (weak red)",
          deutan: "Deutan (weak green)",
          tritan: "Tritan (weak blue)",
        }[colorVision],
      ]),
    );
  });
}

async function tryAgainAfterFailure({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  const server: ServerAnswers = heldAnswers(api);
  await mount(<RouterProvider router={routerTo(api, server)} />);
  api.settingsRequests.fail(new ServerFailureError());
  const notice: HTMLElement = await canvas.findByRole("alert");
  await expect(notice).toHaveTextContent("The settings could not be loaded. claude-lens has written the error");
  await expect(notice).not.toHaveTextContent("earlier answer");
  await expect(canvas.queryByRole("table")).toBeNull();

  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  await expect(api.settingsRequests.asked).toHaveLength(2);
  api.settingsRequests.answer(someSettings());
  await expect(await canvas.findByRole("table")).toBeVisible();
  await expect(canvas.queryByRole("alert")).toBeNull();

  server.gate.askAgain(EVERYTHING);
  api.settingsRequests.fail(new ServerFailureError());
  await expect(await canvas.findByRole("alert")).toHaveTextContent("are from an earlier answer.");
  await expect(canvas.getByRole("table")).toBeVisible();

  // The gate lets one request go at a time, so a second press during the first one sends none.
  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  await userEvent.click(canvas.getByRole("button", { name: "Try again" }));
  await expect(api.settingsRequests.asked).toHaveLength(4);
}

async function expectLookWithoutServer({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  const live = new LiveUpdatesInMemory();
  await mount(<RouterProvider router={routerTo(api, heldAnswers(api), new ThemeChoicesInMemory(), live)} />);
  api.settingsRequests.fail(new NoAnswerError({ cause: new TypeError("Failed to fetch") }));
  await waitFor((): Promise<void> =>
    expect(canvas.getByRole("status")).toHaveTextContent("claude-lens gives no answer at the moment"),
  );
  // The notice in the header then says it for the whole page.
  live.become("lost");
  await waitFor((): Promise<void> => expect(canvas.getByRole("status")).toBeEmptyDOMElement());

  await userEvent.click(canvas.getByRole("radio", { name: "Dark" }));

  await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(canvas.queryByRole("alert")).toBeNull();
}

async function expectNothingOfUnknownAnswer({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerTo(api)} />);

  api.settingsRequests.fail(new UnexpectedAnswerError(200));

  await expect(await canvas.findByRole("alert")).toHaveTextContent("do not fit together, as after an update.");
  await expect(canvas.getByRole("link", { name: "Load this page anew" })).toHaveAttribute("href", "/settings");
  await expect(canvas.queryByRole("table")).toBeNull();
  await expect(canvas.queryByRole("region", { name: "History" })).toBeNull();
}

async function expectHistoryUnavailable({ canvas, mount }: Context): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerTo(api)} />);

  api.settingsRequests.fail(new HistoryUnavailableError());

  await expect(await canvas.findByRole("alert")).toHaveTextContent("cannot be read at the moment");
}

async function showSettings(
  mount: Context["mount"],
  settings: SettingsOverview,
  themeChoices: ThemeChoicesInMemory = new ThemeChoicesInMemory(),
): Promise<void> {
  const api = new ApiInMemory();
  await mount(<RouterProvider router={routerTo(api, heldAnswers(api), themeChoices)} />);

  api.settingsRequests.answer(settings);
}

function settingsWith(autoCompact: Partial<AutoCompactOverview>): SettingsOverview {
  return someSettings({ autoCompact });
}

// Each row with its cells apart, the head of the columns first.
function rowsOf(canvas: Context["canvas"]): string[] {
  return canvas
    .getAllByRole("row")
    .map((row: HTMLElement): string => [...row.children].map((cell: Element): string => textOf(cell)).join(" | "));
}

// What warns has the icon of a warning beside its words, and so does not speak by its color alone.
function warningsOf(canvas: Context["canvas"]): string[] {
  const windows: HTMLElement = canvas.getByRole("region", { name: "Context and auto-compact" });

  return [...windows.querySelectorAll("p:has(svg)")].map(textOf);
}

function textOf(element: Element): string {
  const pieces: string[] = [];
  const walker: TreeWalker = document.createTreeWalker(element, NodeFilter.SHOW_TEXT);
  while (walker.nextNode() !== null) {
    pieces.push(walker.currentNode.textContent ?? "");
  }

  return pieces.join(" ").replace(/\s+/g, " ").trim();
}

function linesOf(element: Element): number {
  const range: Range = document.createRange();
  range.selectNodeContents(element);

  return range.getClientRects().length;
}

function framedIn(color: string | undefined, canvas: Context["canvas"]): string[] {
  return canvas
    .getAllByRole("radio")
    .filter((radio: HTMLElement): boolean => getComputedStyle(optionOf(radio)).borderTopColor === color)
    .map(valueOfOption);
}

function valueOfOption(radio: HTMLElement): string {
  return optionOf(radio).textContent;
}

function optionOf(radio: HTMLElement): Element {
  return radio.closest("label") ?? document.body;
}

function routerTo(
  api: ApiInMemory,
  server: ServerAnswers = heldAnswers(api),
  themeChoices: ThemeChoicesInMemory = new ThemeChoicesInMemory(),
  live: LiveUpdatesInMemory = new LiveUpdatesInMemory(),
): DataRouter {
  const element: React.ReactElement = (
    <SettingsPage server={server} live={live} formats={new Formats("en-US", "UTC")} themeChoices={themeChoices} />
  );

  return createMemoryRouter([{ path: "/settings", element }], { initialEntries: ["/settings"] });
}
