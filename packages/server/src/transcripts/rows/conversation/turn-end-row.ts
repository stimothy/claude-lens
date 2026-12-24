import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, OPTIONAL_COUNT, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { ConversationFactReading } from "../row-reading";

const TURN_END_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName("durationMs", "isMeta", "messageCount", "pendingBackgroundAgentCount", "subtype"),
};

const TURN_END_ROW: z.ZodType<{ durationMs: number | null }> = z.object({ durationMs: OPTIONAL_COUNT });

/**
 * Reads the row that Claude Code writes when a turn of the main conversation has ended.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, or if the duration is malformed.
 */
export function readTurnEndRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { durationMs }: { durationMs: number | null } = checkedRow(row, TURN_END_ROW);

  return {
    outcome: "fact",
    fact: { kind: "turnEnd", time: context.time, durationInMilliseconds: durationMs },
    context,
    unknownParts: [
      ...missingParts,
      ...(durationMs === null ? ["durationMs"] : []),
      ...unknownFields(row, TURN_END_FIELDS),
    ],
  };
}
