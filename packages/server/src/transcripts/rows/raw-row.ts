import { z } from "zod";

import { shortNameOrWithheld } from "./row-name";
import { UnreadableRowError } from "./unreadable-row-error";

/** Checks a text that a row may leave out or set to `null`, which both become `null`. */
export const OPTIONAL_TEXT: z.ZodType<string | null> = z.string().nullable().default(null);

/** Checks a number that counts something. */
export const COUNT: z.ZodType<number> = z.int().nonnegative();

/** Checks a count that a row may leave out or set to `null`, which both become `null`. */
export const OPTIONAL_COUNT: z.ZodType<number | null> = COUNT.nullable().default(null);

/**
 * Checks a text that a row is read without, so that one of another form becomes `null` instead of refusing the row.
 *
 * The check itself tells nobody that such a value was lost. A schema that uses it therefore either goes through
 * {@link tolerantlyCheckedRow}, which names the lost fields, or its reader reports the field itself when it is missing.
 */
export const DISPENSABLE_TEXT: z.ZodType<string | null> = OPTIONAL_TEXT.catch(null);

/** Checks a count that a row is read without, in the way of {@link DISPENSABLE_TEXT}. */
export const DISPENSABLE_COUNT: z.ZodType<number | null> = OPTIONAL_COUNT.catch(null);

/** Checks a yes or no that a row is read without, in the way of {@link DISPENSABLE_TEXT}. */
export const DISPENSABLE_FLAG: z.ZodType<boolean | null> = z.boolean().nullable().default(null).catch(null);

/** Checks a time in UTC as Claude Code writes it, and turns it into a date. */
export const TIME: z.ZodType<Date> = z.iso.datetime().transform((text: string): Date => new Date(text));

const RAW_ROW: z.ZodType<RawRow> = z.looseObject({ type: z.string() });

/** A row of which nothing but the type is checked yet. */
export interface RawRow {
  /** What the row says it is. */
  type: string;
  /** Every other field, as it came from the file. */
  [name: string]: unknown;
}

/** What a check made of a row that it reads in spite of some malformed fields. */
export interface TolerantCheck<Checked> {
  /** The fields of the row, in which a dispensable one that is malformed is `null`. */
  checked: Checked;
  /** The fields that were lost this way, each by its path, for the unknown parts of the reading. */
  lostParts: string[];
}

/**
 * Turns a line of a transcript into an object that has a type.
 *
 * @throws {@link UnreadableRowError} if the line is no JSON object or has no type.
 */
export function rawRowFrom(line: string): RawRow {
  let json: unknown;
  try {
    json = JSON.parse(line);
  } catch {
    // The error of JSON.parse quotes the line, which can hold a secret, so it is not handed on as the cause.
    throw new UnreadableRowError(null, []);
  }
  const row: z.ZodSafeParseResult<RawRow> = RAW_ROW.safeParse(json);
  if (!row.success) {
    throw new UnreadableRowError(null, []);
  }

  return row.data;
}

/** Names the kind of a row by its type and, where it has one, its subtype. A part that is no short name is withheld. */
export function rowTypeOf(row: RawRow): string {
  const type: string = shortNameOrWithheld(row.type);

  return typeof row.subtype === "string" ? `${type}/${shortNameOrWithheld(row.subtype)}` : type;
}

/**
 * Checks the fields of a row that a schema asks for and hands them out with their types.
 *
 * @throws {@link UnreadableRowError} if a field is missing or malformed. It names every such field.
 */
export function checkedRow<Checked>(row: RawRow, schema: z.ZodType<Checked>): Checked {
  const checked: z.ZodSafeParseResult<Checked> = schema.safeParse(row);
  if (!checked.success) {
    throw new UnreadableRowError(rowTypeOf(row), malformedFields(checked.error));
  }

  return checked.data;
}

/**
 * Checks the fields of a row as {@link checkedRow} does, and also names every field that the check turned into `null`
 * because it was malformed.
 *
 * @throws {@link UnreadableRowError} if a field that is not dispensable is missing or malformed.
 */
export function tolerantlyCheckedRow<Checked>(row: RawRow, schema: z.ZodType<Checked>): TolerantCheck<Checked> {
  const checked: Checked = checkedRow(row, schema);

  return { checked, lostParts: lostPartsOf(row, checked, "") };
}

/**
 * Names the fields that a check found missing or malformed, each once by its path.
 *
 * Every place in a list is written as `[]`. A key can come from the file, as the names of the models in a cost total do,
 * so a key that is no short name is withheld.
 */
export function malformedFields(error: z.ZodError): string[] {
  return [...new Set(error.issues.map((issue: z.core.$ZodIssue): string => pathOf(issue.path)))];
}

/** Finds which of the fields that every known row has are missing from this one, so that their absence is reported. */
export function missingFields<Checked>(checked: Checked, names: readonly (keyof Checked & string)[]): string[] {
  return names.filter((name: keyof Checked & string): boolean => checked[name] === null);
}

function pathOf(keys: PropertyKey[]): string {
  return keys
    .map((key: PropertyKey): string => (typeof key === "number" ? "[]" : `.${shortNameOrWithheld(String(key))}`))
    .join("")
    .replace(/^\./, "");
}

function lostPartsOf(raw: unknown, checked: unknown, path: string): string[] {
  // A part that the check handed on unchanged has lost nothing, however deep it is nested.
  if (raw === checked || !isRecord(raw) || !isRecord(checked)) {
    return [];
  }

  return Object.entries(checked).flatMap(([name, value]: [string, unknown]): string[] => {
    const original: unknown = raw[name];
    if (value === null) {
      return original === null || original === undefined ? [] : [path + name];
    }

    return lostPartsOf(original, value, `${path}${name}.`);
  });
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}
