import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow } from "../raw-row";
import { isShortName, isWithheld, shortNameOrWithheld } from "../row-name";
import { StandaloneFactReading } from "../row-reading";
import { NamedSession } from "./session-facts";

const DERIVED_FROM_FIELDS: KnownFields = {
  ...knownByName("sessionId", "type", "v"),
  sessions: knownByName("id", "type", "via"),
};

const DERIVED_FROM_ROW: z.ZodType<DerivedFromRow> = z.object({
  sessionId: z.string(),
  sessions: z.array(z.unknown()),
});

const ENTRY: z.ZodType<Entry> = z.object({
  id: z.string().refine(isShortName),
  type: z.unknown().optional(),
  via: z.unknown().optional(),
});

interface DerivedFromRow {
  sessionId: string;
  sessions: unknown[];
}

interface Entry {
  id: string;
  type?: unknown;
  via?: unknown;
}

/**
 * Reads the row that lists the sessions that this one derives from, by Claude Code's own account.
 *
 * An entry that names no session is reported and left out, and the others are read.
 *
 * @throws {@link UnreadableRowError} if the session or the list is missing or malformed.
 */
export function readDerivedFromRow(row: RawRow): StandaloneFactReading {
  const { sessionId, sessions: entries }: DerivedFromRow = checkedRow(row, DERIVED_FROM_ROW);
  const sessions: NamedSession[] = entries.flatMap(namedSession);

  return {
    outcome: "fact",
    fact: { kind: "derivedFrom", sessionId, sessions },
    context: null,
    unknownParts: [
      ...(sessions.length < entries.length ? ["sessions[].id"] : []),
      ...(sessions.some(({ type }: NamedSession): boolean => isUnknown(type)) ? ["sessions[].type"] : []),
      ...(sessions.some(({ via }: NamedSession): boolean => isUnknown(via)) ? ["sessions[].via"] : []),
      ...unknownFields(row, DERIVED_FROM_FIELDS),
    ],
  };
}

function namedSession(candidate: unknown): NamedSession[] {
  const entry: Entry | undefined = ENTRY.safeParse(candidate).data;

  return entry === undefined ? [] : [{ id: entry.id, type: guardedName(entry.type), via: guardedName(entry.via) }];
}

function guardedName(name: unknown): string | null {
  return typeof name === "string" ? shortNameOrWithheld(name) : null;
}

function isUnknown(name: string | null): boolean {
  return name === null || isWithheld(name);
}
