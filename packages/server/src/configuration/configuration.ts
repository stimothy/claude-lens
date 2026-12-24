/** What the server needs to know before it can start, worked out once and handed on by the start-up code. */
export interface Configuration {
  /** The folder in which Claude Code keeps its files. The tool only reads there. */
  claudeFolder: string;
  /** The folder that holds everything the tool keeps. */
  dataFolder: string;
  /** The SQLite file with the history of the sessions. It lies in the data folder, which protects it. */
  databaseFile: string;
  /** The file whose lock a server holds for as long as it runs. Only the code of that lock may open it. */
  lockFile: string;
  /** The port that the server listens on. At 0, which no setting can say, the system chooses a free one. */
  port: number;
  /** What the user should hear about the settings although the server can start with them, in whole sentences. */
  warnings: string[];
}
