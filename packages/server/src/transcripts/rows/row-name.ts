// No name that is handed on can look like this one.
const WITHHELD_NAME = "<withheld>";

const SHORT_NAME = /^[A-Za-z0-9_.-]{1,64}$/;

/**
 * Hands on a name that a row gives, such as its type or the name of a field, only if it looks like a name.
 *
 * A row can hold anything where a name is expected, and a transcript can hold secrets. Every name that comes from a row
 * therefore passes through here before it reaches a reading, a fact or an error.
 */
export function shortNameOrWithheld(name: string): string {
  return SHORT_NAME.test(name) ? name : WITHHELD_NAME;
}
