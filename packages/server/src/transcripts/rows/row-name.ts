// No name that is handed on can look like this one.
const WITHHELD_NAME = "<withheld>";

const SHORT_NAME = /^[A-Za-z0-9_.-]{1,64}$/;

// A plugin puts its own name in front of the names of its skills and agents, as in plugin:skill.
const MOST_PARTS_OF_A_QUALIFIED_NAME = 3;

/**
 * Hands on a name that a row gives, such as its type or the name of a field, only if it looks like a name.
 *
 * A row can hold anything where a name is expected, and a transcript can hold secrets. Every name that comes from a row
 * therefore passes through here before it reaches a reading, a fact or an error.
 */
export function shortNameOrWithheld(name: string): string {
  return isShortName(name) ? name : WITHHELD_NAME;
}

/**
 * Hands on the name of a skill or of a type of agent, which can have up to three parts with a colon between them.
 *
 * Each part has to look like a name, as {@link shortNameOrWithheld} asks. Every other name goes through that function.
 */
export function qualifiedNameOrWithheld(name: string): string {
  const parts: string[] = name.split(":");

  return parts.length <= MOST_PARTS_OF_A_QUALIFIED_NAME && parts.every(isShortName) ? name : WITHHELD_NAME;
}

/** Tells whether a name was withheld, so that the reading reports it while the transcript still exists. */
export function isWithheld(name: string | null): boolean {
  return name === WITHHELD_NAME;
}

/** Tells whether a text that came from a row looks like a name. */
export function isShortName(text: string): boolean {
  return SHORT_NAME.test(text);
}
