/**
 * How the page stands to the server.
 *
 * - `connecting`: the page has just begun and does not know yet.
 * - `open`: changes reach the page.
 * - `lost`: no change reaches the page, such as when the server is gone. The page goes on trying.
 * - `stopped`: the same, after a page of this browser has stopped the server.
 */
export type Connection = "connecting" | "lost" | "open" | "stopped";

/** Something of the server that a page has to ask for again. */
export type News = BareNews | SessionsNews;

/**
 * Something changed, and nothing more is known of it.
 *
 * - `everything`: anything can have changed, such as while the page heard nothing.
 * - `reading`: the state of the reading.
 * - `running`: which sessions run.
 */
export interface BareNews {
  /** What has changed. */
  kind: "everything" | "reading" | "running";
}

/** Something of sessions changed. */
export interface SessionsNews {
  /** What has changed. */
  kind: "sessions";
  /** The sessions, or `null` when any session can be among them. */
  sessionIds: string[] | null;
}

/** The port through which a page hears of the server. */
export interface LiveUpdates {
  /** How the page stands to the server now. */
  readonly connection: Connection;
  /** Has a function called after each change of `connection`, until the function that it gives back is called. */
  onConnection: (listener: () => void) => () => void;
  /** Has a function called with all news, until the function that it gives back is called. */
  onNews: (listener: (news: News) => void) => () => void;
  /** Tells every page of this browser that the server has agreed to stop. */
  tellStopped: () => void;
}

/** Tells whether no change reaches the page, so that what an older answer said of this moment is no longer known. */
export function isCutOff(connection: Connection): boolean {
  return connection === "lost" || connection === "stopped";
}
