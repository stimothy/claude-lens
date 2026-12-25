/** A server that was started in a process of its own and goes on when the command has ended. */
export interface BackgroundServer {
  /** The ID of its process. */
  processId: number;
  /** Tells whether the process has ended. */
  hasEnded(): boolean;
  /** Reads what the process has written to its log so far, a text for each entry. */
  words(): string[];
}
