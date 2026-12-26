import { ColorVision, Theme, ThemeChoice } from "./theme-choice";

/** What the user reads for the two choices, wherever they can be made. */
export const CHOICE_LABELS: Record<keyof ThemeChoice, string> = {
  theme: "Theme",
  colorVision: "Color vision",
};

/** What the user reads for each theme. */
export const THEME_LABELS: Record<Theme, string> = {
  system: "Same as the system",
  light: "Light",
  dark: "Dark",
};

/** What the user reads for each color set. */
export const COLOR_VISION_LABELS: Record<ColorVision, string> = {
  default: "Default",
  protan: "Protan (weak red)",
  deutan: "Deutan (weak green)",
  tritan: "Tritan (weak blue)",
};
