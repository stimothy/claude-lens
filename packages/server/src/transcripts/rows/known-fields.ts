import { shortNameOrWithheld } from "./row-name";

/**
 * The names of the fields that an object of a transcript is known to have.
 *
 * A name leads to the fields known inside it, or to `null` when nobody looks inside it. For a list, these are the fields
 * of each of its entries.
 */
export interface KnownFields {
  /** What is known of the field with this name. */
  readonly [name: string]: KnownFields | null;
}

/** Lists fields that are known by their name only, whatever they hold. */
export function knownByName(...names: string[]): KnownFields {
  return Object.fromEntries(names.map((name: string): [string, null] => [name, null]));
}

/**
 * Finds the fields of an object that are not known, and names each once by its path.
 *
 * A field inside a list has the path `list[].field`, so the same field has the same path wherever in the list it stands.
 * A list inside a list is not searched. A field whose name is no short name is withheld, but still counts as unknown.
 */
export function unknownFields(object: object, known: KnownFields): string[] {
  return [...new Set(unknownFieldsIn(object, known, ""))];
}

function unknownFieldsIn(object: object, known: KnownFields, path: string): string[] {
  return Object.entries(object).flatMap(([name, value]: [string, unknown]): string[] => {
    const safeName: string = shortNameOrWithheld(name);
    const fieldPath: string = path === "" ? safeName : `${path}.${safeName}`;
    if (!Object.hasOwn(known, name)) {
      return [fieldPath];
    }
    const knownInside: KnownFields | null = known[name] ?? null;

    if (knownInside === null) {
      return [];
    }
    if (Array.isArray(value)) {
      return value.filter(isObject).flatMap((entry: object): string[] => {
        return unknownFieldsIn(entry, knownInside, `${fieldPath}[]`);
      });
    }

    return isObject(value) ? unknownFieldsIn(value, knownInside, fieldPath) : [];
  });
}

function isObject(value: unknown): value is object {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
