/** The themes a user can choose. The first one follows the setting of the operating system. */
export const THEMES = ["system", "light", "dark"] as const;

/** The color sets a user can choose, one for each type of color blindness beside the default. */
export const COLOR_VISIONS = ["default", "protan", "deutan", "tritan"] as const;

/** One of the themes. */
export type Theme = (typeof THEMES)[number];

/** One of the color sets. */
export type ColorVision = (typeof COLOR_VISIONS)[number];

/** What a user chose, in the menu of the header or on the page for the settings. */
export interface ThemeChoice {
  /** Light, dark or whatever the operating system asks for. */
  theme: Theme;
  /** The set of colors that is shown in that theme. */
  colorVision: ColorVision;
}

/** Where the choice is kept between two visits. */
export interface ThemeChoices {
  /** Reads the choice of an earlier visit, or the one of the system and the default set if there is none. */
  load(): ThemeChoice;
  /** Keeps the theme for the next visit, and leaves the color set that is kept as it is. */
  saveTheme(theme: Theme): void;
  /** Keeps the color set for the next visit, and leaves the theme that is kept as it is. */
  saveColorVision(colorVision: ColorVision): void;
  /**
   * Has a function called when another page may have kept another choice, until the function that it gives back is called.
   * What is kept now has to be loaded then. A choice of this page itself does not count.
   */
  onChangeElsewhere(listener: () => void): () => void;
}

/** The part of the page's root element that the style sheet reads the choice from. */
export type ThemedElement = Pick<HTMLElement, "dataset">;

/** Turns two values from outside into a choice. A value that this version does not know counts as no choice. */
export function toThemeChoice(theme: string | null | undefined, colorVision: string | null | undefined): ThemeChoice {
  return {
    theme: THEMES.find((known: Theme): boolean => known === theme) ?? "system",
    colorVision: COLOR_VISIONS.find((known: ColorVision): boolean => known === colorVision) ?? "default",
  };
}

/**
 * Shows what the user chose on an earlier visit, and from then on every choice that another page of the browser keeps. The
 * page does this before anything is painted, so it never flashes and misses no choice while the app is still loading.
 *
 * @returns A function that ends the following.
 */
export function followSavedChoice(page: ThemedElement, choices: ThemeChoices): () => void {
  const stop: () => void = choices.onChangeElsewhere((): void => showChoice(page, choices.load()));
  showChoice(page, choices.load());

  return stop;
}

/** Reads the choice that the page shows at the moment. */
export function readShownChoice(page: ThemedElement): ThemeChoice {
  return toThemeChoice(page.dataset.theme, page.dataset.colorVision);
}

/** Changes the colors of the page to a choice, through the two attributes that theme.css knows. */
export function showChoice(page: ThemedElement, choice: ThemeChoice): void {
  if (choice.theme === "system") {
    delete page.dataset.theme;
  } else {
    page.dataset.theme = choice.theme;
  }

  if (choice.colorVision === "default") {
    delete page.dataset.colorVision;
  } else {
    page.dataset.colorVision = choice.colorVision;
  }
}
