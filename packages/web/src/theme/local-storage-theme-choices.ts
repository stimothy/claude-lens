import { ColorVision, Theme, ThemeChoice, ThemeChoices, toThemeChoice } from "./theme-choice";

const THEME_KEY = "claude-lens.theme";
const COLOR_VISION_KEY = "claude-lens.color-vision";

/**
 * Keeps the choice in the browser, for the address that the page was loaded from. A browser can refuse its storage, so
 * every method can throw a `DOMException`. Creating an object never does.
 */
export class LocalStorageThemeChoices implements ThemeChoices {
  /** Reads what this browser holds. */
  public load(): ThemeChoice {
    return toThemeChoice(localStorage.getItem(THEME_KEY), localStorage.getItem(COLOR_VISION_KEY));
  }

  /** Writes the theme alone, also when it is the one of a page without a choice. */
  public saveTheme(theme: Theme): void {
    localStorage.setItem(THEME_KEY, theme);
  }

  /** Writes the color set alone, also when it is the one of a page without a choice. */
  public saveColorVision(colorVision: ColorVision): void {
    localStorage.setItem(COLOR_VISION_KEY, colorVision);
  }
}
