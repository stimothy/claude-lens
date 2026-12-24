import { z } from "zod";

import { ListPosition, positionOf } from "./list-position";
import { UnusableParameterError } from "./unusable-parameter-error";

const WHOLE_NUMBER = /^\d{1,9}$/;
const MOMENT: z.ZodType<string> = z.iso.datetime();

/** Finds the parameter of a name in the address of a request, or nothing if the address has none. */
export type ParameterLookup = (name: string) => string | undefined;

/**
 * Reads a whole number from 1 to the greatest that is allowed, or takes the usual one if the address names none.
 *
 * @throws {@link UnusableParameterError} for anything else.
 */
export function readCount(find: ParameterLookup, name: string, usual: number, greatest: number): number {
  const text: string | undefined = find(name);
  const count: number = text === undefined ? usual : Number(WHOLE_NUMBER.exec(text)?.[0] ?? 0);
  if (count < 1 || count > greatest) {
    throw new UnusableParameterError(name);
  }

  return count;
}

/**
 * Reads a moment in the form of ISO 8601 and in UTC, such as `2026-01-15T10:00:00Z`, or gives `null` if the address names
 * none.
 *
 * @throws {@link UnusableParameterError} for anything else.
 */
export function readMoment(find: ParameterLookup, name: string): Date | null {
  const text: string | undefined = find(name);
  if (text === undefined) {
    return null;
  }
  if (!MOMENT.safeParse(text).success) {
    throw new UnusableParameterError(name);
  }

  return new Date(text);
}

/**
 * Reads a place in the list of sessions, or gives `null` if the address names none.
 *
 * @throws {@link UnusableParameterError} for a text that was never handed out as a place.
 */
export function readPosition(find: ParameterLookup, name: string): ListPosition | null {
  const text: string | undefined = find(name);
  if (text === undefined) {
    return null;
  }
  const position: ListPosition | null = positionOf(text);
  if (position === null) {
    throw new UnusableParameterError(name);
  }

  return position;
}
