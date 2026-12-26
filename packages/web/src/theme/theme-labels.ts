import { ColorVision, Theme } from "./theme-choice";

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
