import { RawRow } from "./raw-row";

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
 * Finds the fields of a row that are not known, and names each once by its path.
 *
 * A field inside a list has the path `list[].field`, so the same field has the same path wherever in the list it stands.
 */
export function unknownFields(row: RawRow, known: KnownFields): string[] {
  return [...new Set(unknownFieldsIn(row, known, ""))];
}

function unknownFieldsIn(value: unknown, known: KnownFields, path: string): string[] {
  if (Array.isArray(value)) {
    return value.flatMap((entry: unknown): string[] => unknownFieldsIn(entry, known, `${path}[]`));
  }
  if (typeof value !== "object" || value === null) {
    return [];
  }

  return Object.entries(value).flatMap(([name, inner]: [string, unknown]): string[] => {
    const fieldPath: string = path === "" ? name : `${path}.${name}`;
    if (!Object.hasOwn(known, name)) {
      return [fieldPath];
    }
    const knownInside: KnownFields | null = known[name] ?? null;

    return knownInside === null ? [] : unknownFieldsIn(inner, knownInside, fieldPath);
  });
}
