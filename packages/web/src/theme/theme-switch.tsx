import { useState } from "react";

import { ChoiceField } from "../look";
import {
  COLOR_VISIONS,
  ColorVision,
  readShownChoice,
  showChoice,
  Theme,
  ThemeChoice,
  ThemeChoices,
  THEMES,
} from "./theme-choice";
import styles from "./theme-switch.module.css";

const THEME_LABELS: Record<Theme, string> = {
  system: "Same as the system",
  light: "Light",
  dark: "Dark",
};
const COLOR_VISION_LABELS: Record<ColorVision, string> = {
  default: "Default",
  protan: "Protan (weak red)",
  deutan: "Deutan (weak green)",
  tritan: "Tritan (weak blue)",
};

/** What the switch needs from the page that shows it. */
export interface ThemeSwitchProps {
  /** Keeps each choice for the next visit. */
  choices: ThemeChoices;
}

/** Lets the user choose the theme and the color set. A choice changes the page at once and is kept for the next visit. */
export function ThemeSwitch({ choices }: ThemeSwitchProps): React.ReactElement {
  const [choice, setChoice]: [ThemeChoice, (next: ThemeChoice) => void] = useState<ThemeChoice>((): ThemeChoice =>
    readShownChoice(document.documentElement),
  );

  // Both save last, because the browser can refuse its storage, and the page then still shows the choice.
  function chooseTheme(theme: Theme): void {
    show({ ...choice, theme });
    choices.saveTheme(theme);
  }

  function chooseColorVision(colorVision: ColorVision): void {
    show({ ...choice, colorVision });
    choices.saveColorVision(colorVision);
  }

  function show(next: ThemeChoice): void {
    setChoice(next);
    showChoice(document.documentElement, next);
  }

  return (
    <div className={styles.switch}>
      <ChoiceField
        label="Theme"
        options={THEMES}
        optionLabels={THEME_LABELS}
        value={choice.theme}
        onChoose={chooseTheme}
      />
      <ChoiceField
        label="Colors"
        options={COLOR_VISIONS}
        optionLabels={COLOR_VISION_LABELS}
        value={choice.colorVision}
        onChoose={chooseColorVision}
      />
    </div>
  );
}
