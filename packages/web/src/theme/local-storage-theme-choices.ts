import { ColorVision, Theme, ThemeChoice, ThemeChoices, toThemeChoice } from "./theme-choice";

const THEME_KEY = "claude-lens.theme";
const COLOR_VISION_KEY = "claude-lens.color-vision";

/**
 * Keeps the choice in the browser, for the address that the page was loaded from. A browser can refuse its storage, so
 * every method that loads or saves can throw a `DOMException`. Creating an object never does.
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
  /**
   * Listens to the event with which the browser tells every other page of the address that one of them has written. It is the
   * one way beside the port `LiveUpdates` in which a page hears of another, and the linter refuses the event anywhere else. A
   * page that the browser keeps in its memory after the user has left it hears nothing, so it counts as told when it is
   * brought back.
   */
  public onChangeElsewhere(listener: () => void): () => void {
    function hearOfReturn({ persisted }: PageTransitionEvent): void {
      if (persisted) {
        listener();
      }
    }
    window.addEventListener("storage", listener);
    window.addEventListener("pageshow", hearOfReturn);

    return (): void => {
      window.removeEventListener("storage", listener);
      window.removeEventListener("pageshow", hearOfReturn);
    };
  }
}
