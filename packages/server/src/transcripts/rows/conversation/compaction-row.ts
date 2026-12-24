import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, missingFields, OPTIONAL_COUNT, OPTIONAL_TEXT, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isWithheld, shortNameOrWithheld } from "../row-name";
import { ConversationFactReading } from "../row-reading";

const COMPACTION_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName("content", "isMeta", "level", "logicalParentUuid", "subtype"),
  compactMetadata: knownByName(
    "cumulativeDroppedTokens",
    "durationMs",
    "postTokens",
    "preCompactDiscoveredTools",
    "preCompactOrganizations",
    "preCompactOrganizationsCoverStart",
    "preTokens",
    "precomputed",
    "preservedMessages",
    "preservedSegment",
    "trigger",
  ),
};

// Only some compactions are prepared, so a row that does not say so is nothing new.
const REPORTED_WHEN_MISSING = ["trigger", "preTokens", "postTokens", "cumulativeDroppedTokens", "durationMs"] as const;

const METADATA: z.ZodType<Metadata> = z.object({
  trigger: OPTIONAL_TEXT,
  preTokens: OPTIONAL_COUNT,
  postTokens: OPTIONAL_COUNT,
  cumulativeDroppedTokens: OPTIONAL_COUNT,
  durationMs: OPTIONAL_COUNT,
  precomputed: z.boolean().nullable().default(null),
});
const COMPACTION_ROW: z.ZodType<CompactionRow> = z.object({
  logicalParentUuid: OPTIONAL_TEXT,
  compactMetadata: METADATA.nullable().default(null),
});

interface Metadata {
  trigger: string | null;
  preTokens: number | null;
  postTokens: number | null;
  cumulativeDroppedTokens: number | null;
  durationMs: number | null;
  precomputed: boolean | null;
}

interface CompactionRow {
  logicalParentUuid: string | null;
  compactMetadata: Metadata | null;
}

/**
 * Reads the row that marks where a conversation was compacted.
 *
 * A row that lacks its figures still says that there was a compaction and when.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, or if a field that the fact is read
 * from is malformed.
 */
export function readCompactionRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { compactMetadata: metadata, logicalParentUuid }: CompactionRow = checkedRow(row, COMPACTION_ROW);
  const trigger: string | null = typeof metadata?.trigger === "string" ? shortNameOrWithheld(metadata.trigger) : null;

  return {
    outcome: "fact",
    fact: {
      kind: "compaction",
      trigger,
      tokensBefore: metadata?.preTokens ?? null,
      tokensAfter: metadata?.postTokens ?? null,
      droppedTokensSoFar: metadata?.cumulativeDroppedTokens ?? null,
      durationInMilliseconds: metadata?.durationMs ?? null,
      wasPrepared: metadata?.precomputed ?? null,
      followsUuid: logicalParentUuid,
    },
    context,
    unknownParts: [
      ...missingParts,
      ...(logicalParentUuid === null ? ["logicalParentUuid"] : []),
      ...missingFigures(metadata),
      ...(isWithheld(trigger) ? ["compactMetadata.trigger"] : []),
      ...unknownFields(row, COMPACTION_FIELDS),
    ],
  };
}

function missingFigures(metadata: Metadata | null): string[] {
  if (metadata === null) {
    return ["compactMetadata"];
  }

  return missingFields(metadata, REPORTED_WHEN_MISSING).map((name: string): string => `compactMetadata.${name}`);
}
