const HEAD = /^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z \[(?<processId>\d+)\] /;
const BEFORE_EACH_HEAD = /(?=^\d{4}-\d\d-\d\dT\d\d:\d\d:\d\d\.\d{3}Z \[\d+\] )/m;

/** Puts the time and the process in front of a text, so that the entries of two servers can be told apart in one log. */
export function entryOf(text: string, time: Date, processId: number): string {
  return `${time.toISOString()} [${processId}] ${text}`;
}

/**
 * Reads what one process has written to a log, without the head of each entry. What stands before the first entry counts as
 * its own: Node.js writes there by itself when it cannot even load the code that writes entries.
 */
export function textsOf(log: string, processId: number): string[] {
  return log
    .split(BEFORE_EACH_HEAD)
    .filter((entry: string): boolean =>
      [undefined, String(processId)].includes(HEAD.exec(entry)?.groups?.["processId"]),
    )
    .map((entry: string): string => entry.replace(HEAD, "").trimEnd())
    .filter((text: string): boolean => text !== "");
}
