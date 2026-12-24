/** What stands in the place of something that is not shown. No name that is handed on can look like it. */
export const WITHHELD = "<withheld>";

const SHORT_NAME = /^[A-Za-z0-9_.-]{1,64}$/;

/** Tells whether a text looks like a name, and not like something that a session says. */
export function isShortName(text: string): boolean {
  return SHORT_NAME.test(text);
}

/**
 * Hands on a name that comes from elsewhere, such as the type of a row or the code of an error, only if it looks like a
 * name.
 *
 * A transcript can hold anything where a name is expected, secrets too. A name that comes from one passes through here
 * before it is shown or logged. Most pass it already before they are stored, but not the names that a call holds, such as
 * that of its model.
 */
export function shortNameOrWithheld(name: string): string {
  return isShortName(name) ? name : WITHHELD;
}
