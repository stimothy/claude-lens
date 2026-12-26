import { useSyncExternalStore } from "react";

import { ColorVision, readShownChoice, showChoice, Theme, ThemeChoice, ThemeChoices } from "./theme-choice";

/** The choice that the page shows, and the ways to make another one. */
export interface ThemeControl {
  /** What the page shows now, whoever has chosen it. */
  choice: ThemeChoice;
  /** Shows a theme at once and keeps it for the next visit. */
  chooseTheme: (theme: Theme) => void;
  /** Shows a color set at once and keeps it for the next visit. */
  chooseColorVision: (colorVision: ColorVision) => void;
}

/**
 * Lets a part of the page show and change the choice. The root element of the page is the one place that holds what is shown,
 * so every part that uses this shows the same, also after a choice in another part or in another page of the browser.
 */
export function useThemeChoice(choices: ThemeChoices): ThemeControl {
  const theme: Theme = useSyncExternalStore(watchShownChoice, (): Theme => readShown().theme);
  const colorVision: ColorVision = useSyncExternalStore(watchShownChoice, (): ColorVision => readShown().colorVision);

  // Both save last, because the browser can refuse its storage, and the page then still shows the choice.
  function chooseTheme(chosen: Theme): void {
    showChoice(document.documentElement, { ...readShown(), theme: chosen });
    choices.saveTheme(chosen);
  }

  function chooseColorVision(chosen: ColorVision): void {
    showChoice(document.documentElement, { ...readShown(), colorVision: chosen });
    choices.saveColorVision(chosen);
  }

  return { choice: { theme, colorVision }, chooseTheme, chooseColorVision };
}

function readShown(): ThemeChoice {
  return readShownChoice(document.documentElement);
}

function watchShownChoice(listener: () => void): () => void {
  const observer = new MutationObserver(listener);
  observer.observe(document.documentElement, { attributeFilter: ["data-theme", "data-color-vision"] });

  return (): void => observer.disconnect();
}
