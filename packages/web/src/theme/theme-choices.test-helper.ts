import { ThemeChoice, ThemeChoices } from "./theme-choice";

/** Keeps a choice in memory, so that no story reaches the storage that all of them share. */
export class ThemeChoicesInMemory implements ThemeChoices {
  private saved: ThemeChoice;

  /** Starts with the choice of an earlier visit, or with none. */
  public constructor(saved: ThemeChoice = { theme: "system", colorVision: "default" }) {
    this.saved = saved;
  }

  /** Reads the last choice. */
  public load(): ThemeChoice {
    return this.saved;
  }

  /** Replaces the last choice. */
  public save(choice: ThemeChoice): void {
    this.saved = choice;
  }
}
