import { z } from "zod";

import { TokenCounts } from "../../../pricing";
import { KnownFields, knownByName, unknownFields } from "../known-fields";
import { checkedRow, COUNT, OPTIONAL_TEXT, RawRow } from "../raw-row";
import { ContextReading, CONVERSATION_FIELDS, readContext } from "../row-context";
import { FactReading } from "../row-reading";

const CACHE_WRITE_FIELDS: KnownFields = knownByName("ephemeral_1h_input_tokens", "ephemeral_5m_input_tokens");

const ITERATION_FIELDS: KnownFields = {
  ...knownByName("cache_creation_input_tokens", "cache_read_input_tokens", "input_tokens", "output_tokens", "type"),
  cache_creation: CACHE_WRITE_FIELDS,
};

const USAGE_FIELDS: KnownFields = {
  ...knownByName(
    "cache_creation_input_tokens",
    "cache_read_input_tokens",
    "fallback_credit",
    "inference_geo",
    "input_tokens",
    "output_tokens",
    "service_tier",
    "speed",
  ),
  cache_creation: CACHE_WRITE_FIELDS,
  iterations: ITERATION_FIELDS,
  output_tokens_details: knownByName("thinking_tokens"),
  server_tool_use: knownByName("web_fetch_requests", "web_search_requests"),
};

/** The fields that a row with a message of the model has or may have. */
export const ASSISTANT_FIELDS: KnownFields = {
  ...CONVERSATION_FIELDS,
  ...knownByName(
    "advisorModel",
    "apiBlockIndex",
    "attributionAgent",
    "attributionMcpServer",
    "attributionMcpTool",
    "attributionSkill",
    "effort",
    "madeBy",
    "perTurnEffort",
    "promptCacheRequested",
    "requestId",
    "requestRef",
    "requestedModel",
    "serverClassifierRequest",
    "staysIfReplyIsCut",
    "thinkingDisplay",
    "thinkingDurationMs",
    "toolInputStreamMs",
    "wireIngestContext",
    "wireToolInputs",
  ),
  message: {
    ...knownByName(
      "container",
      "content",
      "context_management",
      "diagnostics",
      "id",
      "input_transformations",
      "model",
      "role",
      "stop_details",
      "stop_reason",
      "stop_sequence",
      "type",
    ),
    usage: USAGE_FIELDS,
  },
};

// The only form of the iterations that was seen. Tokens of any other form may be billed apart from the totals.
const FAMILIAR_ITERATIONS: z.ZodType = z
  .array(z.looseObject({ type: z.literal("message") }))
  .max(1)
  .nullish();

const CACHE_WRITES: z.ZodType<CacheWrites | null> = z
  // Keeps the fields that are not known, because the error of a sum that fails names them.
  .looseObject({ ephemeral_5m_input_tokens: COUNT, ephemeral_1h_input_tokens: COUNT })
  .nullable()
  .default(null);

const USAGE: z.ZodType<Usage> = z
  .object({
    input_tokens: COUNT,
    output_tokens: COUNT,
    output_tokens_details: z
      .object({ thinking_tokens: COUNT.nullable().default(null) })
      .nullable()
      .default(null),
    cache_read_input_tokens: COUNT,
    cache_creation_input_tokens: COUNT,
    cache_creation: CACHE_WRITES,
    speed: OPTIONAL_TEXT,
    inference_geo: OPTIONAL_TEXT,
    service_tier: OPTIONAL_TEXT,
    server_tool_use: z
      .object({ web_search_requests: COUNT.nullable().default(null) })
      .nullable()
      .default(null),
    iterations: z.unknown().optional(),
    fallback_credit: z.unknown().optional(),
  })
  .superRefine((usage: Usage, check: z.RefinementCtx<Usage>): void => {
    for (const path of fieldsThatDoNotAddUp(usage)) {
      check.addIssue({ code: "custom", path });
    }
  });

const CALL_ROW: z.ZodType<CallRow> = z.object({
  requestRef: OPTIONAL_TEXT,
  apiBlockIndex: COUNT.nullable().default(null),
  effort: OPTIONAL_TEXT,
  message: z.object({ id: z.string(), model: z.string(), stop_reason: OPTIONAL_TEXT, usage: USAGE }),
});

interface CacheWrites {
  ephemeral_5m_input_tokens: number;
  ephemeral_1h_input_tokens: number;
}

interface Usage {
  input_tokens: number;
  output_tokens: number;
  output_tokens_details: { thinking_tokens: number | null } | null;
  cache_read_input_tokens: number;
  cache_creation_input_tokens: number;
  cache_creation: CacheWrites | null;
  speed: string | null;
  inference_geo: string | null;
  service_tier: string | null;
  server_tool_use: { web_search_requests: number | null } | null;
  iterations?: unknown;
  fallback_credit?: unknown;
}

interface CallRow {
  requestRef: string | null;
  apiBlockIndex: number | null;
  effort: string | null;
  message: { id: string; model: string; stop_reason: string | null; usage: Usage };
}

/**
 * Reads one of the rows that an answered call is written as.
 *
 * @throws {@link UnreadableRowError} if the row does not say which call it belongs to, which model answered or what the
 * call used, if the token counts do not add up, or if a field that is there is malformed.
 */
export function readCallRow(row: RawRow): FactReading {
  const { context, missingParts }: ContextReading = readContext(row);
  const { apiBlockIndex, effort, message, requestRef }: CallRow = checkedRow(row, CALL_ROW);
  const { usage }: { usage: Usage } = message;
  const unknownParts: string[] = [
    ...missingParts,
    ...(apiBlockIndex === null ? ["apiBlockIndex"] : []),
    ...unknownFields(row, ASSISTANT_FIELDS),
    ...unfamiliarUsage(usage),
  ];

  return {
    outcome: "fact",
    fact: {
      kind: "call",
      messageId: message.id,
      requestId: requestRef,
      blockIndex: apiBlockIndex,
      time: context.time,
      model: message.model,
      stopReason: message.stop_reason,
      effort,
      tokens: tokenCounts(usage),
      thinkingTokens: usage.output_tokens_details?.thinking_tokens ?? null,
      speed: usage.speed,
      processingPlace: usage.inference_geo,
      serviceTier: usage.service_tier,
      webSearches: usage.server_tool_use?.web_search_requests ?? null,
      unknownUsageParts: unknownParts.filter((part: string): boolean => part.startsWith("message.usage.")),
    },
    context,
    unknownParts,
  };
}

function tokenCounts(usage: Usage): TokenCounts {
  return {
    uncachedInput: usage.input_tokens,
    output: usage.output_tokens,
    // The check of the usage lets a call without the split pass only when it wrote nothing to the cache.
    fiveMinuteCacheWrite: usage.cache_creation?.ephemeral_5m_input_tokens ?? 0,
    oneHourCacheWrite: usage.cache_creation?.ephemeral_1h_input_tokens ?? 0,
    cacheRead: usage.cache_read_input_tokens,
  };
}

function fieldsThatDoNotAddUp(usage: Usage): string[][] {
  const total: number = usage.cache_creation_input_tokens;
  if (usage.cache_creation === null) {
    return total === 0 ? [] : [["cache_creation"]];
  }
  const { ephemeral_5m_input_tokens: fiveMinutes, ephemeral_1h_input_tokens: oneHour }: CacheWrites =
    usage.cache_creation;

  if (fiveMinutes + oneHour === total) {
    return [];
  }

  // A kind of cache write that is not known yet is the likeliest cause, so the error points at it.
  return [
    ["cache_creation_input_tokens"],
    ...unknownFields(usage.cache_creation, CACHE_WRITE_FIELDS).map((name: string): string[] => [
      "cache_creation",
      name,
    ]),
  ];
}

function unfamiliarUsage(usage: Usage): string[] {
  const parts: string[] = [];
  if (!FAMILIAR_ITERATIONS.safeParse(usage.iterations).success) {
    parts.push("message.usage.iterations");
  }
  // Only an empty credit was seen, so nobody knows what a filled one does to the price.
  if (usage.fallback_credit !== null && usage.fallback_credit !== undefined) {
    parts.push("message.usage.fallback_credit");
  }

  return parts;
}
