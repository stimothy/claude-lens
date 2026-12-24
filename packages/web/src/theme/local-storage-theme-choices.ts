import { ThemeChoice, ThemeChoices, toThemeChoice } from "./theme-choice";

const THEME_KEY = "claude-lens.theme";
const COLOR_VISION_KEY = "claude-lens.color-vision";

/**
 * Keeps the choice in the browser, for the address that the page was loaded from. A browser can refuse its storage, so
 * both methods can throw a `DOMException`. Creating an object never does.
 */
export class LocalStorageThemeChoices implements ThemeChoices {
  /** Reads what this browser holds. */
  public load(): ThemeChoice {
    return toThemeChoice(localStorage.getItem(THEME_KEY), localStorage.getItem(COLOR_VISION_KEY));
  }

  /** Writes both values, also when they are the ones of a page without a choice. */
  public save(choice: ThemeChoice): void {
    localStorage.setItem(THEME_KEY, choice.theme);
    localStorage.setItem(COLOR_VISION_KEY, choice.colorVision);
  }
}
