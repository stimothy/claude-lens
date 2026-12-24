import { z } from "zod";

import { shortNameOrWithheld } from "./row-name";
import { UnreadableRowError } from "./unreadable-row-error";

/** Checks a text that a row may leave out or set to `null`, which both become `null`. */
export const OPTIONAL_TEXT: z.ZodType<string | null> = z.string().nullable().default(null);

/** Checks a number that counts something. */
export const COUNT: z.ZodType<number> = z.int().nonnegative();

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
    const fields: string[] = checked.error.issues.map((issue: z.core.$ZodIssue): string =>
      issue.path.map(String).join("."),
    );
    throw new UnreadableRowError(rowTypeOf(row), fields);
  }

  return checked.data;
}
