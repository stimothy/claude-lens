import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isWithheld, shortNameOrWithheld } from "../row-name";
import { ConversationFactReading } from "../row-reading";
import { ORIGIN, Origin } from "./prompt-row";

const QUEUED_MESSAGE_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName("rendered", "renderedInHumanTurn", "renderedRole"),
  attachment: knownByName(
    "commandMode",
    "delivery_id",
    "humanTurn",
    "isMeta",
    "origin",
    "prompt",
    "reminderId",
    "reportPointer",
    "rowSource",
    "runId",
    "source_uuid",
    "timestamp",
    "toolsUsedDelta",
    "type",
    "usage",
  ),
};

const QUEUED_MESSAGE: z.ZodType = z.object({ attachment: z.object({ type: z.literal("queued_command") }) });
const QUEUED_MESSAGE_ROW: z.ZodType<QueuedMessageRow> = z.object({ attachment: z.object({ origin: ORIGIN }) });

interface QueuedMessageRow {
  attachment: { origin: Origin | null };
}

/** Tells whether an attachment is a message that arrived while Claude was working. */
export function isQueuedMessageRow(row: RawRow): boolean {
  return QUEUED_MESSAGE.safeParse(row).success;
}

/**
 * Reads the row of a message that arrived while Claude was working, without its text.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, or if the origin is malformed.
 */
export function readQueuedMessageRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { attachment }: QueuedMessageRow = checkedRow(row, QUEUED_MESSAGE_ROW);
  const origin: string | null = attachment.origin === null ? null : shortNameOrWithheld(attachment.origin.kind);

  return {
    outcome: "fact",
    fact: { kind: "queuedMessage", origin },
    context,
    unknownParts: [
      ...missingParts,
      ...(origin === null || isWithheld(origin) ? ["attachment.origin"] : []),
      ...unknownFields(row, QUEUED_MESSAGE_FIELDS),
    ],
  };
}
