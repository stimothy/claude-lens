const CURSOR = /^(?<time>-?\d+|none)\.(?<sessionKey>\d+)$/;
const NO_TIME = "none";

/** A place in the list of sessions, which runs from the latest activity to the earliest and ends with those without one. */
export interface ListPosition {
  /** When the session at this place was last active, in milliseconds since 1970, or `null` if it has no time. */
  time: number | null;
  /** The key of that session, which orders sessions of the same time. */
  sessionKey: number;
}

/** Writes a place as the text that a page hands back to get what follows. */
export function cursorOf({ time, sessionKey }: ListPosition): string {
  return `${time ?? NO_TIME}.${sessionKey}`;
}

/** Reads the text of a place, or gives `null` for one that this server cannot have written. */
export function positionOf(cursor: string): ListPosition | null {
  const { time, sessionKey }: Record<string, string | undefined> = CURSOR.exec(cursor)?.groups ?? {};
  const position: ListPosition = { time: time === NO_TIME ? null : Number(time), sessionKey: Number(sessionKey) };

  return Number.isSafeInteger(position.time ?? 0) && Number.isSafeInteger(position.sessionKey) ? position : null;
}
