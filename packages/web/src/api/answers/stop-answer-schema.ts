import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { StopAnswer } from "@claude-lens/contract";

/** Checks that the server has agreed to stop. */
export const STOP_ANSWER: z.ZodType<StopAnswer> = schemaOf<StopAnswer>()(z.object({ stopping: z.literal(true) }));
