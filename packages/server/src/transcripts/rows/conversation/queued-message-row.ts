import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, RawRow, rowTypeOf } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { isWithheld, shortNameOrWithheld } from "../row-name";
import { ConversationFactReading, NoFactReading } from "../row-reading";
import { ORIGIN, Origin } from "./prompt-row";

const QUEUED_MESSAGE_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName("rendered", "renderedInHumanTurn", "renderedRole"),
  attachment: knownByName(
    "commandMode",
    "delivery_id",
    "forwardedIntent",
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
const FORWARDED: z.ZodType = z.object({ attachment: z.object({ forwardedIntent: z.unknown().refine(isGiven) }) });
const QUEUED_MESSAGE_ROW: z.ZodType<QueuedMessageRow> = z.object({ attachment: z.object({ origin: ORIGIN }) });

interface QueuedMessageRow {
  attachment: { origin: Origin | null };
}

/** Tells whether an attachment is a message that arrived while Claude was working, or a prompt handed down to an agent. */
export function isQueuedMessageRow(row: RawRow): boolean {
  return QUEUED_MESSAGE.safeParse(row).success;
}

/** Tells whether such an attachment is an earlier prompt of the user that was handed down to an agent. */
export function isForwardedPromptRow(row: RawRow): boolean {
  return FORWARDED.safeParse(row).success;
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

/**
 * Reads the row of a prompt that was handed down to an agent, which gives no fact, because nobody sent it to the agent.
 *
 * Its time is when the user wrote the prompt, before the agent ran. The reading therefore leaves out where the row
 * belongs, so that nobody takes it for the start of the agent.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs.
 */
export function readForwardedPromptRow(row: RawRow): NoFactReading {
  const { missingParts }: ContextReading = readContext(row);

  return { outcome: "noFact", rowType: rowTypeOf(row), context: null, unknownParts: missingParts };
}

function isGiven(value: unknown): boolean {
  return value !== undefined && value !== null;
}
