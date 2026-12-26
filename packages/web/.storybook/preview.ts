import type { Preview } from "@storybook/react-vite";

import { readShownChoice, showChoice, ThemeChoice } from "../src/theme/theme-choice";
import "../src/theme/font.css";
import "../src/theme/sizes.css";
import "../src/theme/theme.css";
import { giveWindowItsWidth } from "./window-width";

export default {
  // A story with a problem that the accessibility check finds fails as a test. The addon alone would only warn. The rule
  // asks for 24 by 24 pixels, or room around it, for what is pressed. The check leaves it out unless it is turned on.
  parameters: { a11y: { test: "error", config: { rules: [{ id: "target-size", enabled: true }] } } },
  beforeEach: [giveWindowItsWidth, keepShownChoice],
} satisfies Preview;

// The stories of a file share one page, so what a story changes on its root element is taken back after it.
function keepShownChoice(): () => void {
  const before: ThemeChoice = readShownChoice(document.documentElement);

  return (): void => showChoice(document.documentElement, before);
}
