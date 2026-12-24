import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, OPTIONAL_TEXT, RawRow } from "../raw-row";
import { ContextReading, readContext } from "../row-context";
import { ConversationFactReading } from "../row-reading";
import { ASSISTANT_FIELDS } from "./call-row";

const API_ERROR_FIELDS: KnownFields = { ...ASSISTANT_FIELDS, ...knownByName("error", "isApiErrorMessage") };

// A text of any other form may be a message with words of the session in it, which the history must not keep.
const ERROR_CODE: z.ZodType<string> = z.string().regex(/^[a-z][a-z_]{0,63}$/);

// ASSUMPTION: no real row of this kind was seen. The shape rests on public reports of Claude Code's users, which show an
// assistant row with isApiErrorMessage set to true, the model <synthetic> and a short name in the field error.
const API_ERROR_ROW: z.ZodType<ApiErrorRow> = z.object({ requestRef: OPTIONAL_TEXT, error: z.unknown().optional() });

const NOTHING: z.ZodType = z.literal(0).nullish();
const USAGE_OF_NOTHING: z.ZodType = z
  .object({
    input_tokens: NOTHING,
    output_tokens: NOTHING,
    cache_read_input_tokens: NOTHING,
    cache_creation_input_tokens: NOTHING,
    cache_creation: z.object({ ephemeral_5m_input_tokens: NOTHING, ephemeral_1h_input_tokens: NOTHING }).nullish(),
    server_tool_use: z.object({ web_search_requests: NOTHING }).nullish(),
  })
  .nullish();
const MESSAGE_WITH_USAGE: z.ZodType<{ usage?: unknown }> = z.object({ usage: z.unknown().optional() });

interface ApiErrorRow {
  requestRef: string | null;
  error?: unknown;
}

/** Tells whether the row of an assistant message stands for an error of the API and not for an answer of the model. */
export function isApiErrorRow(row: RawRow): boolean {
  return row.isApiErrorMessage === true;
}

/**
 * Reads the row of a request that the API answered with an error.
 *
 * Usage in such a row was never seen, and the fact has no place for it. `message.usage` is therefore an unknown part when
 * one of seven counts is above zero or malformed: the four totals of the tokens, the two kinds of cache write and the web
 * searches. The other known fields of the usage are not looked at.
 *
 * @throws {@link UnreadableRowError} if the row does not say where it belongs, or if the link to its request is malformed.
 */
export function readApiErrorRow(row: RawRow): ConversationFactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { error, requestRef }: ApiErrorRow = checkedRow(row, API_ERROR_ROW);
  const errorCode: string | null = ERROR_CODE.safeParse(error).data ?? null;
  const isErrorUnknown: boolean = errorCode === null && error !== undefined && error !== null;

  return {
    outcome: "fact",
    fact: { kind: "apiError", requestId: requestRef, errorCode },
    context,
    unknownParts: [
      ...missingParts,
      ...unknownFields(row, API_ERROR_FIELDS),
      ...(isErrorUnknown ? ["error"] : []),
      ...(saysItUsedSomething(row) ? ["message.usage"] : []),
    ],
  };
}

function saysItUsedSomething(row: RawRow): boolean {
  const usage: unknown = MESSAGE_WITH_USAGE.safeParse(row.message).data?.usage;

  return !USAGE_OF_NOTHING.safeParse(usage).success;
}
