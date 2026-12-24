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

/** The one story that uses the real storage of the browser. A choice shows at once and is kept there. */
export const KeptByTheBrowser: StoryObj<typeof ThemeSwitch> = {
  args: { choices: new LocalStorageThemeChoices() },
  beforeEach: useEmptyStorage,
  play: chooseDarkAndTritan,
};

export default {
  component: ThemeSwitch,
  args: { choices: new ThemeChoicesInMemory() },
} satisfies Meta<typeof ThemeSwitch>;

function showLightAndProtan(): void {
  showChoice(document.documentElement, { theme: "light", colorVision: "protan" });
}

async function expectLightAndProtan({ canvas }: StoryContext<ThemeSwitchProps>): Promise<void> {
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
