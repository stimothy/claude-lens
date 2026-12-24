/** What the server needs to know before it can start, worked out once and handed on by the start-up code. */
export interface Configuration {
  /** The folder that holds everything the tool keeps. */
  dataFolder: string;
  /** The SQLite file with the history of the sessions. It lies in the data folder, which protects it. */
  databaseFile: string;
}
