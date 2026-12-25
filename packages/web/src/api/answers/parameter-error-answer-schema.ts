import { schemaOf } from "./schema-of";
import { z } from "./zod";
import { ParameterErrorAnswer } from "@claude-lens/contract";

/** Checks which parameter the server could not use. */
export const PARAMETER_ERROR_ANSWER: z.ZodType<ParameterErrorAnswer> = schemaOf<ParameterErrorAnswer>()(
  z.object({ error: z.literal("bad-request"), parameter: z.string() }),
);
