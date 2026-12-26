/** What was found in the place of the settings file. No error is handed on, because its message names the path. */
export type SettingsFileReading = { state: "missing" } | { state: "read"; text: string } | { state: "unreadable" };

/** The settings file that Claude Code keeps for the user. It is only ever read. */
export interface SettingsFile {
  /**
   * Reads the file anew. The text can hold secrets, so whoever asks takes the settings that it knows from it and hands
   * nothing else on.
   */
  read(): Promise<SettingsFileReading>;
}
