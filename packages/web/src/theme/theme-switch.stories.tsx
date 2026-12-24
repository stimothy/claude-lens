import type { Meta, StoryContext, StoryObj } from "@storybook/react-vite";
import { expect, userEvent } from "storybook/test";

import { LocalStorageThemeChoices } from "./local-storage-theme-choices";
import { showChoice } from "./theme-choice";
import { ThemeChoicesInMemory } from "./theme-choices.test-helper";
import { ThemeSwitch, ThemeSwitchProps } from "./theme-switch";

/** The switch starts with the choice that the page shows already. */
export const EarlierChoice: StoryObj<typeof ThemeSwitch> = {
  beforeEach: showLightAndProtan,
  play: expectLightAndProtan,
};

/** A choice shows at once and is kept in the real storage of the browser. */
export const KeptByTheBrowser: StoryObj<typeof ThemeSwitch> = {
  args: { choices: new LocalStorageThemeChoices() },
  beforeEach: useEmptyStorage,
  play: chooseDarkAndTritan,
};

/** Only what changed is written to the real storage, so two tabs that save at once keep the choices of both. */
export const OnlyTheChangeWritten: StoryObj<typeof ThemeSwitch> = {
  args: { choices: new LocalStorageThemeChoices() },
  beforeEach: useEmptyStorage,
  play: chooseEachAlone,
};

/** Another tab has kept a choice since this page was opened. A choice here adds to it and does not take it back. */
export const ChoiceOfAnotherTab: StoryObj<typeof ThemeSwitch> = { play: chooseTritanBesideDark };

/** A browser that refuses its storage. The choice still shows, and the error stands in the console. */
export const RefusedStorage: StoryObj<typeof ThemeSwitch> = {
  args: { choices: { load: refuse, saveTheme: refuse, saveColorVision: refuse } },
  play: chooseDarkInVain,
};

export default { component: ThemeSwitch } satisfies Meta<typeof ThemeSwitch>;

function showLightAndProtan(): void {
  showChoice(document.documentElement, { theme: "light", colorVision: "protan" });
}

async function expectLightAndProtan({ canvas, mount }: StoryContext<ThemeSwitchProps>): Promise<void> {
  await mount(<ThemeSwitch choices={new ThemeChoicesInMemory()} />);

  await expect(canvas.getByRole("combobox", { name: "Theme" })).toHaveDisplayValue("Light");
  await expect(canvas.getByRole("combobox", { name: "Colors" })).toHaveDisplayValue("Protan (weak red)");
}

function useEmptyStorage(): () => void {
  localStorage.clear();

  return (): void => localStorage.clear();
}

async function chooseDarkAndTritan({ canvas }: StoryContext<ThemeSwitchProps>): Promise<void> {
  const theme: HTMLElement = canvas.getByRole("combobox", { name: "Theme" });
  const colors: HTMLElement = canvas.getByRole("combobox", { name: "Colors" });
  // The story before this one showed another choice, which it must not leave behind.
  await expect(theme).toHaveDisplayValue("Same as the system");
  await expect(colors).toHaveDisplayValue("Default");

  await userEvent.selectOptions(theme, "Dark");
  await userEvent.selectOptions(colors, "Tritan (weak blue)");

  await expect(theme).toHaveDisplayValue("Dark");
  await expect(colors).toHaveDisplayValue("Tritan (weak blue)");
  await expect(localStorage.getItem("claude-lens.theme")).toBe("dark");
  await expect(localStorage.getItem("claude-lens.color-vision")).toBe("tritan");
  await expect(new LocalStorageThemeChoices().load()).toEqual({ theme: "dark", colorVision: "tritan" });
}

async function chooseEachAlone({ canvas }: StoryContext<ThemeSwitchProps>): Promise<void> {
  await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Theme" }), "Dark");
  await expect(Object.entries(localStorage)).toEqual([["claude-lens.theme", "dark"]]);

  localStorage.clear();
  await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Colors" }), "Tritan (weak blue)");
  await expect(Object.entries(localStorage)).toEqual([["claude-lens.color-vision", "tritan"]]);
}

async function chooseTritanBesideDark({ canvas, mount }: StoryContext<ThemeSwitchProps>): Promise<void> {
  const choicesOfTwoTabs = new ThemeChoicesInMemory({ theme: "dark", colorVision: "default" });
  await mount(<ThemeSwitch choices={choicesOfTwoTabs} />);

  await userEvent.selectOptions(canvas.getByRole("combobox", { name: "Colors" }), "Tritan (weak blue)");

  await expect(choicesOfTwoTabs.load()).toEqual({ theme: "dark", colorVision: "tritan" });
}

async function chooseDarkInVain({ canvas }: StoryContext<ThemeSwitchProps>): Promise<void> {
  const theme: HTMLElement = canvas.getByRole("combobox", { name: "Theme" });

  const errors: string[] = await errorsDuring((): Promise<void> => userEvent.selectOptions(theme, "Dark"));

  await expect(theme).toHaveDisplayValue("Dark");
  await expect(document.documentElement).toHaveAttribute("data-theme", "dark");
  await expect(errors).toEqual(["Uncaught Error: This browser refuses its storage."]);
}

function refuse(): never {
  throw new Error("This browser refuses its storage.");
}

// Takes the errors that nothing catches, which would otherwise fail the story.
async function errorsDuring(act: () => Promise<void>): Promise<string[]> {
  const errors: string[] = [];
  function keep(event: ErrorEvent): void {
    event.preventDefault();
    event.stopImmediatePropagation();
    errors.push(event.message);
  }

  window.addEventListener("error", keep, { capture: true });
  try {
    await act();
  } finally {
    window.removeEventListener("error", keep, { capture: true });
  }

  return errors;
}
