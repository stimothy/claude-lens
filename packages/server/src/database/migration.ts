/** One step that changes the tables of the history, or the rows in them, to what newer code expects. */
export interface Migration {
  /** What the step does, for the error that is shown when it fails. */
  description: string;
  /** The statements of the step. They start and end no transaction, because all pending steps share one. */
  sql: string;
}
