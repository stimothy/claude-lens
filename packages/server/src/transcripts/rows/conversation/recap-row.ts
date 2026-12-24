import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { ConversationFactReading } from "../row-reading";

const RECAP_FIELDS: KnownFields = { ...CONVERSATION_FIELDS, ...knownByName("content", "isMeta", "subtype") };

const RECAP_ROW: z.ZodType<{ content: string }> = z.object({ content: z.string() });

/**
 * Reads the row that holds a recap, which Claude Code writes for a user who was away.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, or if it holds no text.
 */
export function readRecapRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { content }: { content: string } = checkedRow(row, RECAP_ROW);

  return {
    outcome: "fact",
    fact: { kind: "recap", text: content },
    context,
    unknownParts: [...missingParts, ...unknownFields(row, RECAP_FIELDS)],
  };
}
