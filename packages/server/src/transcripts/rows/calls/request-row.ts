import { z } from "zod";

import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, OPTIONAL_TEXT, RawRow, TIME } from "../raw-row";
import { StandaloneFactReading } from "../row-reading";

const REQUEST_FIELDS: KnownFields = knownByName(
  "account",
  "agentId",
  "base",
  "cacheControl",
  "echoWireToolInputs",
  "id",
  "keep",
  "params",
  "querySource",
  "requestDigest",
  "sessionId",
  "shapeHash",
  "tail",
  "thread",
  "timestamp",
  "type",
  "version",
);

const REQUEST_ROW: z.ZodType<RequestRow> = z.object({
  id: z.string(),
  sessionId: z.string(),
  agentId: OPTIONAL_TEXT,
  timestamp: TIME,
  querySource: z.string(),
  params: z.object({ model: z.string() }),
});

interface RequestRow {
  id: string;
  sessionId: string;
  agentId: string | null;
  timestamp: Date;
  querySource: string;
  params: { model: string };
}

/**
 * Reads the row that Claude Code writes when it sends a request to the API.
 *
 * @throws {@link UnreadableRowError} if a field is missing or malformed.
 */
export function readRequestRow(row: RawRow): StandaloneFactReading {
  const { agentId, id, params, querySource, sessionId, timestamp }: RequestRow = checkedRow(row, REQUEST_ROW);

  return {
    outcome: "fact",
    fact: {
      kind: "request",
      requestId: id,
      sessionId,
      agentId,
      time: timestamp,
      model: params.model,
      source: querySource,
    },
    context: null,
    unknownParts: unknownFields(row, REQUEST_FIELDS),
  };
}
