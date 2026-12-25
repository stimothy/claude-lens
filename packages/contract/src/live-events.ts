/** The data of the event `sessions`. */
export interface SessionsEvent {
  /** The sessions of which something changed, or `null` when they are so many that any session can be among them. */
  sessionIds: string[] | null;
}

/** The data of an event that only says that something changed. */
export type BareEvent = Record<string, never>;

/** The events that a page can listen to at `/api/events`, each by its name with its data in JSON. */
export interface LiveEvents {
  /** Something was saved for sessions, or `isIncomplete` of them changed. */
  sessions: SessionsEvent;
  /** The state of the reading changed. */
  reading: BareEvent;
  /** Which sessions run, or whether that is known, changed. */
  running: BareEvent;
}
