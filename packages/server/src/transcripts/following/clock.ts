/** What following needs of time. */
export interface Clock {
  /** Calls back once after some milliseconds. The function that it gives cancels that. */
  after(milliseconds: number, ring: () => void): () => void;
  /** Lets everything else that waits in the process have its turn, such as a request to the server. */
  giveWay(): Promise<void>;
  /** The time of day, for whatever says when something happened. */
  now(): Date;
}
