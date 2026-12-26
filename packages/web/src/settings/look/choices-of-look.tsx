import { useId } from "react";

import { Panel } from "../../look";
import {
  CHOICE_LABELS,
  COLOR_VISION_LABELS,
  COLOR_VISIONS,
  THEME_LABELS,
  ThemeChoices,
  ThemeControl,
  THEMES,
  useThemeChoice,
} from "../../theme";
import { WORDING } from "../wording";
import styles from "./choices-of-look.module.css";
import { ColorSample } from "./color-sample";

/** What this part needs from the page. */
export interface ChoicesOfLookProps {
  /** Keeps each choice for the next visit. */
  themeChoices: ThemeChoices;
}

interface ChoicesProps<Option extends string> {
  legend: string;
  options: readonly Option[];
  labels: Record<Option, string>;
  chosen: Option;
  onChoose: (option: Option) => void;
}

/** The theme and the color set with all that can be chosen in view. A choice changes the page, and the sample, at once. */
export function ChoicesOfLook({ themeChoices }: ChoicesOfLookProps): React.ReactElement {
  const { choice, chooseTheme, chooseColorVision }: ThemeControl = useThemeChoice(themeChoices);

  return (
    <Panel title={WORDING.look} beside={<span>{WORDING.keptInBrowser}</span>}>
      <div className={styles.look}>
        <Choices
          legend={CHOICE_LABELS.theme}
          options={THEMES}
          labels={THEME_LABELS}
          chosen={choice.theme}
          onChoose={chooseTheme}
        />
        <Choices
          legend={CHOICE_LABELS.colorVision}
          options={COLOR_VISIONS}
          labels={COLOR_VISION_LABELS}
          chosen={choice.colorVision}
          onChoose={chooseColorVision}
        />
        <ColorSample />
      </div>
    </Panel>
  );
}

function Choices<Option extends string>({
  legend,
  options,
  labels,
  chosen,
  onChoose,
}: ChoicesProps<Option>): React.ReactElement {
  const name: string = useId();

  return (
    <fieldset className={styles.choices}>
      <legend>{legend}</legend>
      <div className={styles.options}>
        {options.map((option: Option): React.ReactElement => (
          <label key={option} className={styles.option}>
            <input type="radio" name={name} checked={option === chosen} onChange={(): void => onChoose(option)} />
            <span>{labels[option]}</span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}
