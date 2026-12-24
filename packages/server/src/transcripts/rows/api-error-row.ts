import { z } from "zod";

import { ASSISTANT_FIELDS } from "./call-row";
import { KnownFields, knownByName, unknownFields } from "./known-fields";
import { checkedRow, OPTIONAL_TEXT, RawRow } from "./raw-row";
import { contextOf } from "./row-context";
import { FactReading, RowContext } from "./row-reading";

const API_ERROR_FIELDS: KnownFields = { ...ASSISTANT_FIELDS, ...knownByName("error", "isApiErrorMessage") };

// A text of any other form may be a message with words of the session in it, which the history must not keep.
const ERROR_CODE: z.ZodType<string> = z.string().regex(/^[a-z][a-z_]{0,63}$/);

// ASSUMPTION: no real row of this kind was seen. The shape rests on public reports of Claude Code's users, which show an
// assistant row with isApiErrorMessage set to true, the model <synthetic> and a short name in the field error.
const API_ERROR_ROW: z.ZodType<ApiErrorRow> = z.object({ requestRef: OPTIONAL_TEXT, error: z.unknown().optional() });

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
 * @throws {@link UnreadableRowError} if a field that the fact or the context needs is malformed.
 */
export function readApiErrorRow(row: RawRow): FactReading {
  const context: RowContext = contextOf(row);
  const { error, requestRef }: ApiErrorRow = checkedRow(row, API_ERROR_ROW);
  const errorCode: string | null = ERROR_CODE.safeParse(error).data ?? null;
  const isErrorUnknown: boolean = errorCode === null && error !== undefined && error !== null;

  return {
    outcome: "fact",
    fact: { kind: "apiError", requestId: requestRef, errorCode },
    context,
    unknownParts: [...unknownFields(row, API_ERROR_FIELDS), ...(isErrorUnknown ? ["error"] : [])],
  };
}
