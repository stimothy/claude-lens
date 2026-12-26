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
