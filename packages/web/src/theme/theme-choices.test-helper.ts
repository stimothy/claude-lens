import { ColorVision, Theme, ThemeChoice, ThemeChoices } from "./theme-choice";

/** Keeps a choice in memory, so that no story reaches the storage that all of them share. */
export class ThemeChoicesInMemory implements ThemeChoices {
  private saved: ThemeChoice;
  private readonly listeners = new Set<() => void>();

  /** Starts with the choice of an earlier visit, or with none. */
  public constructor(saved: ThemeChoice = { theme: "system", colorVision: "default" }) {
    this.saved = saved;
  }

  /** Reads the last choice. */
  public load(): ThemeChoice {
    return this.saved;
  }

  /** Replaces the theme of the last choice. */
  public saveTheme(theme: Theme): void {
    this.saved = { ...this.saved, theme };
  }

  /** Replaces the color set of the last choice. */
  public saveColorVision(colorVision: ColorVision): void {
    this.saved = { ...this.saved, colorVision };
  }

  /** Keeps the function until the one that it gives back is called. */
  public onChangeElsewhere(listener: () => void): () => void {
    this.listeners.add(listener);

    return (): void => void this.listeners.delete(listener);
  }

  /** Keeps a choice as another page of the browser would, which this page is told of. */
  public chooseElsewhere(choice: ThemeChoice): void {
    this.saved = choice;
    this.listeners.forEach((listener: () => void): void => listener());
  }
}
