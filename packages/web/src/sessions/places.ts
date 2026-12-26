import { ADDRESS_OF_SESSIONS } from "../frame";

/** The name of the place in the address of the list. */
export const PLACE_PARAMETER = "before";

/** The address of the first part of the list. */
export const NEWEST_SESSIONS: string = ADDRESS_OF_SESSIONS;

/** The address of the part of the list that follows a place which the server gave. */
export function addressOfOlderSessions(next: string): string {
  return `${NEWEST_SESSIONS}?${new URLSearchParams({ [PLACE_PARAMETER]: next }).toString()}`;
}

/** The address of the page of a session. */
export function addressOfSession(id: string): string {
  return `/sessions/${encodeURIComponent(id)}`;
}

/**
 * Tells whether a session has an address of its own. A name of a session is a link only where it has one.
 *
 * `.` and `..` mean a place in an address and no name there, so the links of such sessions would lead to the list or to the
 * first page. Encoding the dots does not help, because a browser reads `%2E` as a dot before it resolves the address.
 */
export function hasOwnAddress(id: string): boolean {
  return id !== "." && id !== "..";
}
