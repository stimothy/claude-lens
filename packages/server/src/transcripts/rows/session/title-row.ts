import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow } from "../raw-row";
import { StandaloneFactReading } from "../row-reading";

const GENERATED_TITLE_FIELDS: KnownFields = knownByName("aiTitle", "sessionId", "type");
const CUSTOM_TITLE_FIELDS: KnownFields = knownByName("customTitle", "sessionId", "type");

const GENERATED_TITLE_ROW: z.ZodType<GeneratedTitleRow> = z.object({ sessionId: z.string(), aiTitle: z.string() });
const CUSTOM_TITLE_ROW: z.ZodType<CustomTitleRow> = z.object({ sessionId: z.string(), customTitle: z.string() });

interface GeneratedTitleRow {
  sessionId: string;
  aiTitle: string;
}

interface CustomTitleRow {
  sessionId: string;
  customTitle: string;
}

/**
 * Reads the row that holds the title that Claude Code gave the session.
 *
 * @throws {@link UnreadableRowError} if the session or the title is missing or malformed.
 */
export function readGeneratedTitleRow(row: RawRow): StandaloneFactReading {
  const { aiTitle, sessionId }: GeneratedTitleRow = checkedRow(row, GENERATED_TITLE_ROW);

  return {
    outcome: "fact",
    fact: { kind: "title", sessionId, title: aiTitle, source: "generated" },
    context: null,
    unknownParts: unknownFields(row, GENERATED_TITLE_FIELDS),
  };
}

/**
 * Reads the row that holds the title that the user gave the session.
 *
 * @throws {@link UnreadableRowError} if the session or the title is missing or malformed.
 */
export function readCustomTitleRow(row: RawRow): StandaloneFactReading {
  const { customTitle, sessionId }: CustomTitleRow = checkedRow(row, CUSTOM_TITLE_ROW);

  return {
    outcome: "fact",
    fact: { kind: "title", sessionId, title: customTitle, source: "custom" },
    context: null,
    unknownParts: unknownFields(row, CUSTOM_TITLE_FIELDS),
  };
}
