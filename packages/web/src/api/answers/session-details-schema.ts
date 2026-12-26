import { MOMENT } from "./moment";
import { schemaOf } from "./schema-of";
import { SESSION_MODEL, SESSION_SUMMARY_SHAPE, TOKEN_USAGE } from "./session-summary-shape";
import { z } from "./zod";
import { SessionDetails } from "@claude-lens/contract";

/** Checks what the server tells about one session. */
export const SESSION_DETAILS: z.ZodType<SessionDetails> = schemaOf<SessionDetails>()(
  z.object({
    ...SESSION_SUMMARY_SHAPE,
    agents: z.number(),
    context: z
      .object({ answeredAt: MOMENT, model: SESSION_MODEL, promptTokens: z.number(), tokens: TOKEN_USAGE })
      .nullable(),
    missingPrices: z.array(
      z.object({ unknown: z.enum(["model", "processingPlace", "serviceTier", "speed"]), calls: z.number() }),
    ),
    rowsNotUnderstood: z.number(),
    branchedFrom: z.object({ id: z.string(), title: z.string().nullable(), isInHistory: z.boolean() }).nullable(),
  }),
);
