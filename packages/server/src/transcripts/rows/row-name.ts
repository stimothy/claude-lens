import { isShortName, WITHHELD } from "../../disclosure";

// The names that a row gives pass through the same guard as every other name that is shown or logged.
export { isShortName, shortNameOrWithheld } from "../../disclosure";

// A plugin puts its own name in front of the names of its skills and agents, as in plugin:skill.
const MOST_PARTS_OF_A_QUALIFIED_NAME = 3;

/**
 * Hands on the name of a skill or of a type of agent, which can have up to three parts with a colon between them.
 *
 * Each part has to look like a name, as {@link shortNameOrWithheld} asks. Every other name goes through that function.
 */
export function qualifiedNameOrWithheld(name: string): string {
  const parts: string[] = name.split(":");

  return parts.length <= MOST_PARTS_OF_A_QUALIFIED_NAME && parts.every(isShortName) ? name : WITHHELD;
}

/** Tells whether a name was withheld, so that the reading reports it while the transcript still exists. */
export function isWithheld(name: string | null): boolean {
  return name === WITHHELD;
}
