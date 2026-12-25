import { MOMENT } from "./moment";
import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { SessionModel, TokenUsage } from "@claude-lens/contract";

/** Checks the tokens of a call or of several together. */
export const TOKEN_USAGE: z.ZodType<TokenUsage> = schemaOf<TokenUsage>()(
  z.object({
    uncachedInput: z.number(),
    output: z.number(),
    fiveMinuteCacheWrite: z.number(),
    oneHourCacheWrite: z.number(),
    cacheRead: z.number(),
  }),
);

/** Checks a model that answered. */
export const SESSION_MODEL: z.ZodType<SessionModel> = schemaOf<SessionModel>()(
  z.object({ id: z.string(), name: z.string().nullable() }),
);

/**
 * The fields that the list and the answer about one session have in common. They are no schema of their own, so that
 * `schemaOf` compares each of them with the contract as part of an answer. A type written here would hide a difference.
 */
export const SESSION_SUMMARY_SHAPE = {
  id: z.string(),
  title: z.string().nullable(),
  project: z.string().nullable(),
  startedAt: MOMENT.nullable(),
  lastActiveAt: MOMENT.nullable(),
  running: z.enum(["notRunning", "running", "unknown"]),
  models: z.array(SESSION_MODEL),
  calls: z.number(),
  usage: z.object({
    bite: z.number(),
    costInDollars: z.number(),
    tokens: TOKEN_USAGE,
    webSearches: z.number(),
    callsWithoutPrice: z.number(),
    callsInDoubt: z.number(),
  }),
  isIncomplete: z.boolean(),
} as const;
