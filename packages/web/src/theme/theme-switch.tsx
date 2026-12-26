import { ChoiceField } from "../look";
import { COLOR_VISIONS, ThemeChoices, THEMES } from "./theme-choice";
import { CHOICE_LABELS, COLOR_VISION_LABELS, THEME_LABELS } from "./theme-labels";
import styles from "./theme-switch.module.css";
import { ThemeControl, useThemeChoice } from "./use-theme-choice";

/** What the switch needs from the page that shows it. */
export interface ThemeSwitchProps {
  /** Keeps each choice for the next visit. */
  choices: ThemeChoices;
}

/** Lets the user choose the theme and the color set. A choice changes the page at once and is kept for the next visit. */
export function ThemeSwitch({ choices }: ThemeSwitchProps): React.ReactElement {
  const { choice, chooseTheme, chooseColorVision }: ThemeControl = useThemeChoice(choices);

  return (
    <div className={styles.switch}>
      <ChoiceField
        label={CHOICE_LABELS.theme}
        options={THEMES}
        optionLabels={THEME_LABELS}
        value={choice.theme}
        onChoose={chooseTheme}
      />
      <ChoiceField
        label={CHOICE_LABELS.colorVision}
        options={COLOR_VISIONS}
        optionLabels={COLOR_VISION_LABELS}
        value={choice.colorVision}
        onChoose={chooseColorVision}
      />
    </div>
  );
}
