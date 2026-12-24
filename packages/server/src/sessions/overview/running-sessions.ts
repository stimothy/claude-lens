/** Which sessions run at one moment. */
export interface RunningSessionsReading {
  /** The sessions that are known to run. */
  sessionIds: ReadonlySet<string>;
  /** Whether these are all of them. Otherwise it is not known of any other session whether it runs. */
  isComplete: boolean;
}

/** The port to what tells which sessions run now. */
export interface RunningSessions {
  /** Finds the sessions that run now. What cannot be found out makes the reading incomplete and is no failure. */
  now(): Promise<RunningSessionsReading>;
}
