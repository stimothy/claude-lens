import { COLOR_VISIONS, showChoice, Theme, ThemeChoice } from "./theme-choice";

const SHOWN_THEMES: Theme[] = ["light", "dark"];

/** The colors of the theme in which a text can be read on the page. */
export const TEXT_COLORS: string[] = ["text", "text-muted", "action", "success", "warning", "error"];

/** The colors of the theme in which a line or a shape can be seen on the page, but in which no text may stand. */
export const SHAPE_COLORS: string[] = ["border", "focus", "series-1", "series-2", "series-3", "series-4", "series-5"];

/** Reads what the browser shows for colors of the theme at the moment, in the form in which it tells computed colors. */
export function shownColors(names: string[]): string[] {
  const sample: HTMLElement = document.createElement("span");
  document.body.append(sample);

  const colors: string[] = names.map((name: string): string => {
    sample.style.color = `var(--color-${name})`;

    return getComputedStyle(sample).color;
  });
  sample.remove();

  return colors;
}

/**
 * Shows the page in each of the eight sets of colors, one after the other, and leaves the last one.
 *
 * @param check - Looks at the page in a set, which it gets.
 */
export async function inEverySet(check: (set: ThemeChoice) => Promise<void>): Promise<void> {
  for (const theme of SHOWN_THEMES) {
    for (const colorVision of COLOR_VISIONS) {
      const set: ThemeChoice = { theme, colorVision };
      showChoice(document.documentElement, set);

      await check(set);
    }
  }
}
