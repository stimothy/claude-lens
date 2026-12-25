import { schemaOf } from "./schema-of";
import { SESSION_SUMMARY_SHAPE } from "./session-summary-shape";
import { z } from "./zod";
import { SessionList } from "@claude-lens/contract";

/** Checks the list of sessions. */
export const SESSION_LIST: z.ZodType<SessionList> = schemaOf<SessionList>()(
  z.object({
    sessions: z.array(z.object(SESSION_SUMMARY_SHAPE)),
    next: z.string().nullable(),
  }),
);
