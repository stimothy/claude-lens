import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { SessionList } from "@claude-lens/contract";

const MOMENT: z.ZodType<string> = z.string().refine((text: string): boolean => !Number.isNaN(Date.parse(text)));

/** Checks the list of sessions. */
export const SESSION_LIST: z.ZodType<SessionList> = schemaOf<SessionList>()(
  z.object({
    sessions: z.array(
      z.object({
        id: z.string(),
        title: z.string().nullable(),
        project: z.string().nullable(),
        startedAt: MOMENT.nullable(),
        lastActiveAt: MOMENT.nullable(),
        running: z.enum(["notRunning", "running", "unknown"]),
        models: z.array(z.object({ id: z.string(), name: z.string().nullable() })),
        calls: z.number(),
        usage: z.object({
          bite: z.number(),
          costInDollars: z.number(),
          tokens: z.object({
            uncachedInput: z.number(),
            output: z.number(),
            fiveMinuteCacheWrite: z.number(),
            oneHourCacheWrite: z.number(),
            cacheRead: z.number(),
          }),
          webSearches: z.number(),
          callsWithoutPrice: z.number(),
          callsInDoubt: z.number(),
        }),
        isIncomplete: z.boolean(),
      }),
    ),
    next: z.string().nullable(),
  }),
);
